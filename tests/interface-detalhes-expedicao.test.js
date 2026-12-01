const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const detailsView = path.join(__dirname, '..', 'views', 'shipments', 'detalhes.ejs');
const shipment = {
  id: 1,
  reference: 'KS-TEST-1',
  status: 'PAYMENT_PENDING',
  destinationNameSnapshot: 'Destino de teste',
  totalCents: 5000,
  Payment: { status: 'PENDING' },
  items: [{
    skuSnapshot: 'TEST-001',
    nameSnapshot: 'Produto de teste',
    specificationsSnapshot: 'Modelo de teste',
    quantity: 1
  }]
};

async function renderDetails(paymentReturn) {
  return ejs.renderFile(detailsView, {
    pageTitle: 'Expedição de teste',
    flash: null,
    shipment,
    formatMoney: () => 'R$ 50,00',
    currentUser: { name: 'Operador de teste' },
    currentPath: '/shipments/1',
    csrfToken: 'test-token',
    ...(paymentReturn === undefined ? {} : { paymentReturn })
  });
}

test('renders pending shipment details without an optional payment return value', async () => {
  const html = await renderDetails();

  assert.match(html, /Esta expedição ainda não foi concluída/);
  assert.match(html, /Baixar documento demonstrativo em PDF/);
  assert.match(html, /sem depender da Stripe/);
  assert.match(html, /action="\/shipments\/1\/checkout"/);
  assert.match(html, /Abrir ou tentar novamente o checkout/);
});

test('renders a cancellation notice when Stripe returns to a pending shipment', async () => {
  const html = await renderDetails('cancelled');

  assert.match(html, /O checkout foi fechado/);
});
