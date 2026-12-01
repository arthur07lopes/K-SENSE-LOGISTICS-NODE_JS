const {
  stripe,
  isStripeApiEnabled,
  isStripeEnabled
} = require('../../config/configuracao-stripe');
const env = require('../../config/ambiente');
const {
  sequelize,
  Payment,
  Shipment,
  ShipmentItem,
  Product,
  StockMovement,
  WebhookEvent
} = require('../../models/modelos');
const AppError = require('../../utils/erro-assincrono');
const {
  getCheckoutSessionAction,
  getCheckoutIdempotencyKey
} = require('./sessao-checkout');

const integrationIdentifier = 'ksense_checkout_qmavtzre';

function validateCheckoutPayment(checkout, payment, shipmentId) {
  if (checkout.id !== payment.stripeSessionId
    || (checkout.metadata?.shipmentId
      && checkout.metadata.shipmentId !== String(shipmentId))
    || checkout.amount_total !== payment.amountCents
    || checkout.currency?.toLowerCase() !== payment.currency.toLowerCase()) {
    throw new AppError('A Stripe retornou dados que não correspondem a esta expedição.', 409);
  }
}

async function confirmPaidCheckout(checkout, transaction) {
  if (checkout.payment_status !== 'paid') return false;

  const payment = await Payment.findOne({
    where: { stripeSessionId: checkout.id },
    transaction
  });
  if (!payment) return false;

  const shipment = await Shipment.findByPk(payment.ShipmentId, { transaction });
  if (payment.status === 'PAID' && shipment?.status === 'DEMO_CONFIRMED') return true;
  if (shipment?.status !== 'PAYMENT_PENDING') return false;

  validateCheckoutPayment(checkout, payment, shipment.id);
  if (payment.status !== 'PAID') {
    await payment.update({ status: 'PAID' }, { transaction });
  }
  await shipment.update({ status: 'DEMO_CONFIRMED' }, { transaction });
  return true;
}

async function reconcilePaidCheckout(shipmentId, userId) {
  if (!isStripeApiEnabled) return false;

  const payment = await Payment.findOne({
    where: { ShipmentId: shipmentId },
    include: [{
      model: Shipment,
      where: { id: shipmentId, UserId: userId }
    }]
  });
  if (!payment) return false;
  if (payment.status === 'PAID' && payment.Shipment.status === 'DEMO_CONFIRMED') return true;
  if (!['PENDING', 'PAID'].includes(payment.status) || !payment.stripeSessionId) return false;

  let checkout;
  try {
    checkout = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
  } catch (error) {
    console.error(
      'Falha ao consultar sessão Stripe para reconciliar pagamento:',
      error.message,
      error.requestId || ''
    );
    throw new AppError(
      'Não foi possível consultar o checkout na Stripe. Verifique a chave de teste e tente novamente.',
      502
    );
  }
  if (checkout.payment_status !== 'paid') return false;
  validateCheckoutPayment(checkout, payment, shipmentId);

  return sequelize.transaction((transaction) => confirmPaidCheckout(checkout, transaction));
}

async function failPendingCheckout(checkout, transaction) {
  const payment = await Payment.findOne({
    where: { stripeSessionId: checkout.id },
    transaction
  });
  if (!payment || payment.status === 'PAID') return;

  const shipment = await Shipment.findByPk(payment.ShipmentId, {
    include: [{ model: ShipmentItem, as: 'items' }],
    transaction
  });
  if (shipment?.status !== 'PAYMENT_PENDING') return;

  for (const item of shipment.items) {
    const product = await Product.findByPk(item.ProductId, { transaction });
    if (!product) {
      throw new AppError(`Não foi possível restaurar o estoque de ${item.nameSnapshot}.`, 409);
    }

    const balanceAfter = product.quantity + item.quantity;
    await product.update({ quantity: balanceAfter }, { transaction });
    await StockMovement.create({
      ProductId: product.id,
      UserId: shipment.UserId,
      type: 'ENTRY',
      quantity: item.quantity,
      balanceAfter,
      note: `Estorno de expedição ${shipment.reference} por falha no pagamento`
    }, { transaction });
  }

  await shipment.update({ status: 'PAYMENT_FAILED' }, { transaction });
  await payment.update({ status: 'FAILED' }, { transaction });
}

async function createCheckout(shipmentId, userId) {
  if (!isStripeEnabled) {
    throw new AppError(
      'O pagamento Stripe não está configurado. A expedição não pode ser concluída.',
      503
    );
  }

  const shipment = await Shipment.findOne({ where: { id: shipmentId, UserId: userId } });
  if (!shipment) throw new AppError('Expedição não encontrada.', 404);
  if (shipment.status !== 'PAYMENT_PENDING') {
    throw new AppError('Somente expedições aguardando pagamento podem abrir o checkout.', 409);
  }
  if (shipment.totalCents < 50) {
    throw new AppError(
      'O total precisa ser de pelo menos R$ 0,50 para o checkout de teste.',
      400
    );
  }

  const [payment] = await Payment.findOrCreate({
    where: { ShipmentId: shipment.id },
    defaults: {
      ShipmentId: shipment.id,
      status: 'PENDING',
      amountCents: shipment.totalCents,
      currency: env.stripeCurrency
    }
  });
  if (payment.status === 'PAID' && !payment.stripeSessionId) {
    const error = new AppError('O pagamento foi marcado como pago, mas não há sessão Stripe para validá-lo.', 409);
    error.preservePendingShipment = true;
    throw error;
  }

  let previousSessionId = null;
  if (payment.stripeSessionId) {
    previousSessionId = payment.stripeSessionId;
    let previousSession;
    try {
      previousSession = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
    } catch (error) {
      if (error.statusCode !== 404) {
        error.preservePendingShipment = true;
        throw error;
      }
    }

    if (payment.status === 'PAID' && previousSession?.payment_status !== 'paid') {
      const error = new AppError('Não foi possível validar a sessão do pagamento já registrado.', 409);
      error.preservePendingShipment = true;
      throw error;
    }

    let action;
    try {
      action = getCheckoutSessionAction(previousSession, payment.status);
    } catch (error) {
      error.preservePendingShipment = true;
      throw error;
    }

    if (action.type === 'reuse') return action.url;
    if (action.type === 'unavailable') {
      const error = new AppError('A sessão Stripe não possui um endereço de checkout válido.', 502);
      error.preservePendingShipment = true;
      throw error;
    }
    if (action.type === 'complete') {
      if (action.paymentStatus === 'paid') {
        try {
          const confirmed = await sequelize.transaction((transaction) => (
            confirmPaidCheckout(previousSession, transaction)
          ));
          if (!confirmed) {
            throw new AppError('Não foi possível confirmar a expedição paga.', 409);
          }
          return `${env.appBaseUrl}/shipments/${shipment.id}?payment=processing`;
        } catch (error) {
          error.preservePendingShipment = true;
          throw error;
        }
      }
      const error = new AppError(
        'O checkout foi finalizado e o pagamento ainda está sendo confirmado. Tente novamente em instantes.',
        409
      );
      error.preservePendingShipment = true;
      throw error;
    }
    previousSessionId = action.previousSessionId || previousSessionId;
  }

  let checkout;
  try {
    checkout = await stripe.checkout.sessions.create({
      mode: 'payment',
      integration_identifier: integrationIdentifier,
      line_items: [{
        price_data: {
          currency: env.stripeCurrency,
          product_data: { name: `Expedição ${shipment.reference}` },
          unit_amount: shipment.totalCents
        },
        quantity: 1
      }],
      metadata: { shipmentId: String(shipment.id) },
      success_url: `${env.appBaseUrl}/shipments/${shipment.id}?payment=processing`,
      cancel_url: `${env.appBaseUrl}/shipments/${shipment.id}?payment=cancelled`
    }, {
      idempotencyKey: getCheckoutIdempotencyKey(payment.id, previousSessionId || 'initial')
    });
  } catch (error) {
    if (!Number.isInteger(error.statusCode) || error.statusCode >= 500) {
      error.preservePendingShipment = true;
    }
    throw error;
  }

  if (!checkout.url) {
    const error = new AppError('A Stripe não retornou um endereço de checkout válido.', 502);
    error.preservePendingShipment = true;
    throw error;
  }

  try {
    await payment.update({ stripeSessionId: checkout.id, status: 'PENDING' });
  } catch (error) {
    error.preservePendingShipment = true;
    throw error;
  }
  return checkout.url;
}

async function processWebhook(rawBody, signature) {
  if (!isStripeEnabled) throw new AppError('Webhook Stripe não configurado.', 503);
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  } catch {
    throw new AppError('Assinatura ou conteúdo do webhook Stripe inválido.', 400);
  }

  return sequelize.transaction(async (transaction) => {
    const [record, created] = await WebhookEvent.findOrCreate({
      where: { stripeEventId: event.id },
      defaults: { stripeEventId: event.id, type: event.type },
      transaction
    });
    if (!created) return { received: true, duplicate: true };

    if (event.type === 'checkout.session.completed'
      || event.type === 'checkout.session.async_payment_succeeded') {
      await confirmPaidCheckout(event.data.object, transaction);
    } else if (event.type === 'checkout.session.async_payment_failed'
      || event.type === 'checkout.session.expired') {
      await failPendingCheckout(event.data.object, transaction);
    }

    return { received: true, duplicate: false };
  });
}

module.exports = {
  createCheckout,
  processWebhook,
  confirmPaidCheckout,
  reconcilePaidCheckout,
  failPendingCheckout
};
