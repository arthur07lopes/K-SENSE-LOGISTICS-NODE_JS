const test = require('node:test');
const assert = require('node:assert/strict');
const { createShipmentDocument } = require('../src/modules/shipments/documento-expedicao-pdf');

test('creates a downloadable PDF for a confirmed payment', async () => {
  const document = createShipmentDocument({
    reference: 'KS-TEST-1',
    status: 'DEMO_CONFIRMED',
    destinationNameSnapshot: 'Destino demonstrativo',
    createdAt: new Date('2026-12-01T11:00:00Z'),
    totalCents: 5000,
    Payment: { status: 'PAID', updatedAt: new Date('2026-12-01T12:00:00Z') },
    items: [{
      nameSnapshot: 'Produto de teste',
      skuSnapshot: 'SKU-001',
      quantity: 2,
      unitPriceCents: 2500,
      subtotalCents: 5000
    }]
  }, (cents) => `R$ ${(cents / 100).toFixed(2)}`);

  const chunks = [];
  for await (const chunk of document) chunks.push(chunk);
  const pdf = Buffer.concat(chunks);

  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 500);
  assert.match(pdf.toString('latin1'), /%%EOF/);
});

test('creates the PDF locally for an unpaid shipment without a Stripe payment record', async () => {
  const document = createShipmentDocument({
    reference: 'KS-TEST-2',
    destinationNameSnapshot: 'Destino demonstrativo',
    createdAt: new Date('2026-12-01T11:00:00Z'),
    totalCents: 5000,
    status: 'PAYMENT_PENDING',
    items: []
  }, () => 'R$ 50,00');

  const chunks = [];
  for await (const chunk of document) chunks.push(chunk);
  const pdf = Buffer.concat(chunks);

  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 500);
  assert.match(pdf.toString('latin1'), /%%EOF/);
});
