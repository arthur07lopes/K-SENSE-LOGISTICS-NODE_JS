const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Writable } = require('node:stream');

const databasePath = path.join(os.tmpdir(), `k-sense-payment-flow-${process.pid}.sqlite`);
process.env.DATABASE_STORAGE = databasePath;
process.env.SESSION_SECRET = 'test-session-secret-with-more-than-32-characters';
process.env.STRIPE_SECRET_KEY = 'sk_test_local_unit_test_key';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_local_unit_test_secret';

const {
  sequelize,
  User,
  Company,
  Product,
  Shipment,
  Payment,
  StockMovement
} = require('../src/models/modelos');
const {
  confirmDraft,
  listShipments
} = require('../src/modules/shipments/servico-expedicoes');
const {
  confirmPaidCheckout,
  failPendingCheckout
} = require('../src/modules/payments/servico-pagamentos');
const paymentsService = require('../src/modules/payments/servico-pagamentos');
const paymentsController = require('../src/modules/payments/controlador-pagamentos');
const { stripe } = require('../src/config/configuracao-stripe');
const shipmentController = require('../src/modules/shipments/controlador-expedicoes');

let fixture;
let fixtureIndex = 0;

async function setupFixture() {
  await sequelize.sync();
  const suffix = `${process.pid}-${++fixtureIndex}`;
  const user = await User.create({
    name: 'Operador de teste',
    email: `payment-flow-${suffix}@example.test`,
    passwordHash: 'not-a-real-password'
  });
  const company = await Company.create({
    name: 'Destino de teste',
    slug: `payment-destination-${suffix}`,
    website: 'https://example.test',
    description: 'Destino de teste'
  });
  const product = await Product.create({
    sku: `PAYMENT-TEST-${suffix}`,
    name: 'Produto para teste de pagamento',
    category: 'Hardware',
    manufacturer: 'Fabricante',
    model: 'Modelo',
    priceCents: 5000,
    quantity: 10,
    minimumStock: 1
  });

  fixture = { user, company, product };
}

async function createPendingShipment() {
  const shipment = await confirmDraft({
    userId: fixture.user.id,
    draft: createDraft()
  });
  const payment = await Payment.create({
    ShipmentId: shipment.id,
    stripeSessionId: `cs_test_${shipment.id}`,
    status: 'PENDING',
    amountCents: shipment.totalCents,
    currency: 'brl'
  });
  return { shipment, payment };
}

function createDraft() {
  const { company, product } = fixture;
  return {
    company: { id: company.id },
    items: [{
      productId: product.id,
      sku: product.sku,
      name: product.name,
      specifications: 'Produto de teste',
      quantity: 3,
      unitPriceCents: product.priceCents,
      subtotalCents: product.priceCents * 3
    }],
    totalCents: product.priceCents * 3
  };
}

test('checkout failure aborts shipment and restores reserved inventory', async () => {
  await setupFixture();
  const originalCreateCheckout = paymentsService.createCheckout;
  paymentsService.createCheckout = async () => {
    const error = new Error('StripeIdempotencyError');
    error.requestId = 'req_test';
    throw error;
  };

  const req = {
    session: {
      user: { id: fixture.user.id },
      shipmentDraft: createDraft()
    }
  };
  let redirectPath;
  let nextError;
  const originalConsoleError = console.error;
  console.error = () => {};
  const res = {
    redirect(pathname) {
      redirectPath = pathname;
    }
  };

  try {
    await shipmentController.confirm(req, res, (error) => { nextError = error; });
  } finally {
    paymentsService.createCheckout = originalCreateCheckout;
    console.error = originalConsoleError;
  }

  const failedShipment = await Shipment.findOne({
    where: { UserId: fixture.user.id, status: 'PAYMENT_FAILED' }
  });
  assert.equal(redirectPath, `/shipments/${failedShipment.id}?payment=failed`);
  assert.equal(nextError, undefined);
  assert.match(req.session.flash.message, /expedição não foi concluída/);
  assert.ok(failedShipment);
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 10);
  assert.equal(await StockMovement.count({ where: { ProductId: fixture.product.id } }), 2);
});

test('shipment is confirmed only for a paid Checkout Session', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();

  await sequelize.transaction((transaction) => confirmPaidCheckout({
    id: payment.stripeSessionId,
    payment_status: 'unpaid'
  }, transaction));
  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_PENDING');

  await sequelize.transaction((transaction) => confirmPaidCheckout({
    id: payment.stripeSessionId,
    payment_status: 'paid',
    amount_total: payment.amountCents,
    currency: payment.currency
  }, transaction));
  assert.equal((await Shipment.findByPk(shipment.id)).status, 'DEMO_CONFIRMED');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PAID');
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 7);

  await sequelize.transaction((transaction) => failPendingCheckout({
    id: payment.stripeSessionId
  }, transaction));
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 7);
  assert.equal(await StockMovement.count({ where: { ProductId: fixture.product.id } }), 1);
});

test('recovers a paid Checkout Session and confirms both payment and shipment', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();
  await payment.update({ status: 'PAID' });
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    status: 'complete',
    payment_status: 'paid',
    amount_total: payment.amountCents,
    currency: payment.currency,
    metadata: { shipmentId: String(shipment.id) }
  });

  try {
    const checkoutUrl = await paymentsService.createCheckout(shipment.id, fixture.user.id);
    assert.equal(checkoutUrl, `http://localhost:3000/shipments/${shipment.id}?payment=processing`);
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
  }

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'DEMO_CONFIRMED');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PAID');
});

test('a completed but unpaid Checkout Session keeps inventory reserved until its final event', async () => {
  await setupFixture();
  const { shipment } = await createPendingShipment();
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    status: 'complete',
    payment_status: 'unpaid'
  });

  try {
    await assert.rejects(
      paymentsService.createCheckout(shipment.id, fixture.user.id),
      (error) => error.preservePendingShipment === true
    );
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
  }

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_PENDING');
  assert.equal((await Payment.findOne({ where: { ShipmentId: shipment.id } })).status, 'PENDING');
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 7);
});

test('retries an uncertain Stripe request with the same idempotency key', async () => {
  await setupFixture();
  const shipment = await confirmDraft({
    userId: fixture.user.id,
    draft: createDraft()
  });
  const originalCreate = stripe.checkout.sessions.create;
  const idempotencyKeys = [];
  let requests = 0;
  stripe.checkout.sessions.create = async (data, options) => {
    requests += 1;
    idempotencyKeys.push(options.idempotencyKey);
    if (requests === 1) {
      const error = new Error('Stripe request timed out');
      error.statusCode = 500;
      throw error;
    }
    return { id: 'cs_test_retried', url: 'https://checkout.stripe.test/session' };
  };

  try {
    await assert.rejects(
      paymentsService.createCheckout(shipment.id, fixture.user.id),
      (error) => error.preservePendingShipment === true
    );
    assert.equal(
      await paymentsService.createCheckout(shipment.id, fixture.user.id),
      'https://checkout.stripe.test/session'
    );
  } finally {
    stripe.checkout.sessions.create = originalCreate;
  }

  assert.equal(requests, 2);
  assert.equal(idempotencyKeys[0], idempotencyKeys[1]);
  assert.equal((await Payment.findOne({ where: { ShipmentId: shipment.id } })).stripeSessionId, 'cs_test_retried');
  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_PENDING');
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 7);
});

test('retries checkout from a pending shipment without reserving inventory twice', async () => {
  await setupFixture();
  const { shipment } = await createPendingShipment();
  const originalCreateCheckout = paymentsService.createCheckout;
  paymentsService.createCheckout = async () => {
    const error = new Error('Stripe connection failed');
    error.preservePendingShipment = true;
    throw error;
  };
  let redirectPath;
  let nextError;

  try {
    await shipmentController.retryCheckout({
      params: { id: String(shipment.id) },
      session: { user: { id: fixture.user.id } }
    }, {
      redirect(pathname) {
        redirectPath = pathname;
      }
    }, (error) => { nextError = error; });
  } finally {
    paymentsService.createCheckout = originalCreateCheckout;
  }

  assert.equal(redirectPath, `/shipments/${shipment.id}`);
  assert.equal(nextError, undefined);
  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_PENDING');
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 7);
});

test('payment history only returns shipments owned by the requesting user', async () => {
  await setupFixture();
  await confirmDraft({ userId: fixture.user.id, draft: createDraft() });
  const otherUser = await User.create({
    name: 'Outro operador',
    email: `payment-history-${process.pid}-${fixtureIndex}@example.test`,
    passwordHash: 'not-a-real-password'
  });
  await confirmDraft({ userId: otherUser.id, draft: createDraft() });

  const ownShipments = await listShipments(fixture.user.id);

  assert.equal(ownShipments.length, 1);
  assert.equal(ownShipments[0].UserId, fixture.user.id);
});

test('payment history reconciles older paid Stripe sessions before rendering', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  const originalConsoleError = console.error;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    payment_status: 'paid',
    amount_total: payment.amountCents,
    currency: payment.currency
  });
  console.error = () => {};
  const req = {
    query: {},
    session: { user: { id: fixture.user.id } }
  };
  let renderedView;
  let renderedData;
  let nextError;

  try {
    await paymentsController.history(req, {
      render(view, data) {
        renderedView = view;
        renderedData = data;
      }
    }, (error) => { nextError = error; });
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
    console.error = originalConsoleError;
  }

  assert.equal(nextError, undefined);
  assert.equal(renderedView, 'payments/historico');
  assert.equal(renderedData.reconciliationUnavailable, false);
  assert.equal(renderedData.counts.completed, 1);
  assert.equal(renderedData.shipments[0].shipment.id, shipment.id);
  assert.equal(renderedData.shipments[0].state, 'completed');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PAID');
});

test('reconciles a paid Checkout Session when its webhook has not arrived yet', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    payment_status: 'paid',
    metadata: { shipmentId: String(shipment.id) },
    amount_total: payment.amountCents,
    currency: payment.currency
  });

  try {
    assert.equal(await paymentsService.reconcilePaidCheckout(shipment.id, fixture.user.id), true);
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
  }

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'DEMO_CONFIRMED');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PAID');
});

test('reconciles an older paid payment whose shipment status was not updated', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();
  await payment.update({ status: 'PAID' });
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    payment_status: 'paid',
    amount_total: payment.amountCents,
    currency: payment.currency,
    metadata: { shipmentId: String(shipment.id) }
  });

  try {
    assert.equal(await paymentsService.reconcilePaidCheckout(shipment.id, fixture.user.id), true);
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
  }

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'DEMO_CONFIRMED');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PAID');
});

test('does not reconcile a Checkout Session with a mismatched shipment amount', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();
  const originalRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (sessionId) => ({
    id: sessionId,
    payment_status: 'paid',
    metadata: { shipmentId: String(shipment.id) },
    amount_total: payment.amountCents + 1,
    currency: payment.currency
  });

  try {
    await assert.rejects(
      paymentsService.reconcilePaidCheckout(shipment.id, fixture.user.id),
      /não correspondem a esta expedição/
    );
  } finally {
    stripe.checkout.sessions.retrieve = originalRetrieve;
  }

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_PENDING');
  assert.equal((await Payment.findByPk(payment.id)).status, 'PENDING');
});

test('downloads a PDF for a pending payment without calling Stripe', async () => {
  await setupFixture();
  const { shipment } = await createPendingShipment();
  const originalReconcile = paymentsService.reconcilePaidCheckout;
  paymentsService.reconcilePaidCheckout = async () => {
    throw new Error('Stripe must not be called for a local PDF');
  };
  const req = {
    params: { id: String(shipment.id) },
    session: { user: { id: fixture.user.id } }
  };
  let nextError;
  const headers = {};
  const chunks = [];
  const res = new Writable({
    write(chunk, encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    }
  });
  res.setHeader = (name, value) => {
    headers[name] = value;
  };
  const finished = new Promise((resolve, reject) => {
    res.once('finish', resolve);
    res.once('error', reject);
  });

  try {
    await shipmentController.receipt(req, res, (error) => { nextError = error; });
    await finished;
  } finally {
    paymentsService.reconcilePaidCheckout = originalReconcile;
  }

  const pdf = Buffer.concat(chunks);
  assert.equal(headers['Content-Type'], 'application/pdf');
  assert.match(headers['Content-Disposition'], /documento-demonstrativo\.pdf/);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 500);
  assert.equal(nextError, undefined);
});

test('expired or failed checkout restores inventory and does not confirm shipment', async () => {
  await setupFixture();
  const { shipment, payment } = await createPendingShipment();

  await sequelize.transaction((transaction) => failPendingCheckout({
    id: payment.stripeSessionId
  }, transaction));

  assert.equal((await Shipment.findByPk(shipment.id)).status, 'PAYMENT_FAILED');
  assert.equal((await Payment.findByPk(payment.id)).status, 'FAILED');
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 10);

  await sequelize.transaction((transaction) => failPendingCheckout({
    id: payment.stripeSessionId
  }, transaction));
  assert.equal((await Product.findByPk(fixture.product.id)).quantity, 10);
  assert.equal(await StockMovement.count({ where: { ProductId: fixture.product.id } }), 2);
});

test('webhook processing failures return 500 so Stripe can retry delivery', async () => {
  const originalProcessWebhook = paymentsService.processWebhook;
  const originalConsoleError = console.error;
  const statuses = [];
  paymentsService.processWebhook = async () => {
    throw new Error('Temporary database failure');
  };
  console.error = () => {};

  try {
    await paymentsController.webhook({ body: Buffer.from('{}'), get: () => 'signature' }, {
      sendStatus(status) {
        statuses.push(status);
      }
    });
  } finally {
    paymentsService.processWebhook = originalProcessWebhook;
    console.error = originalConsoleError;
  }

  assert.deepEqual(statuses, [500]);
});

test('rejects invalid webhook signatures as client errors', async () => {
  await assert.rejects(
    paymentsService.processWebhook(Buffer.from('{}'), 'invalid-signature'),
    (error) => error.status === 400
  );
});

test.after(async () => {
  await sequelize.close();
  await fs.rm(databasePath, { force: true });
  await fs.rm(`${databasePath}-journal`, { force: true });
});
