const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const historyView = path.join(__dirname, '..', 'views', 'payments', 'historico.ejs');

test('renders payment history filters and downloadable local PDF links', async () => {
  const html = await ejs.renderFile(historyView, {
    pageTitle: 'Histórico de pagamentos',
    flash: null,
    currentUser: { name: 'Operador de teste' },
    currentPath: '/payments',
    csrfToken: 'test-token',
    filter: 'all',
    reconciliationUnavailable: false,
    counts: { all: 2, completed: 1, notCompleted: 1 },
    shipments: [
      {
        state: 'completed',
        shipment: {
          id: 1,
          reference: 'KS-PAID-1',
          destinationNameSnapshot: 'Destino confirmado',
          createdAt: new Date('2026-12-01T12:00:00Z'),
          totalCents: 5000
        }
      },
      {
        state: 'failed',
        shipment: {
          id: 2,
          reference: 'KS-FAILED-2',
          destinationNameSnapshot: 'Destino pendente',
          createdAt: new Date('2026-12-01T12:00:00Z'),
          totalCents: 2000
        }
      }
    ],
    formatMoney: (cents) => `R$ ${(cents / 100).toFixed(2)}`
  });

  assert.match(html, /Concluídos \(1\)/);
  assert.match(html, /Não concluídos \(1\)/);
  assert.match(html, /KS-PAID-1/);
  assert.match(html, /KS-FAILED-2/);
  assert.match(html, /\/shipments\/1\/receipt/);
  assert.match(html, /\/shipments\/2\/receipt/);
  assert.match(html, /não dependem da Stripe/);
  assert.match(html, /não têm validade fiscal/);
});
