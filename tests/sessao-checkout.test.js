const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getCheckoutSessionAction,
  getCheckoutIdempotencyKey
} = require('../src/modules/payments/sessao-checkout');

test('reutiliza uma sessão Stripe aberta', () => {
  assert.deepEqual(
    getCheckoutSessionAction({ id: 'cs_open', status: 'open', url: 'https://checkout.stripe.test/session' }),
    { type: 'reuse', url: 'https://checkout.stripe.test/session' }
  );
});

test('mantém a chave idempotente estável em cada tentativa de checkout', () => {
  const action = getCheckoutSessionAction({ id: 'cs_expired', status: 'expired' });

  assert.deepEqual(action, { type: 'create', previousSessionId: 'cs_expired' });
  assert.equal(getCheckoutIdempotencyKey(12, 'attempt-1'), 'ksense-payment-12-attempt-1');
  assert.equal(getCheckoutIdempotencyKey(12, 'attempt-1'), 'ksense-payment-12-attempt-1');
  assert.notEqual(getCheckoutIdempotencyKey(12, 'attempt-2'), 'ksense-payment-12-attempt-1');
  assert.notEqual(getCheckoutIdempotencyKey(12, 'cs_expired'), getCheckoutIdempotencyKey(12, 'cs_another'));
});

test('não cria outra sessão quando o checkout já foi concluído', () => {
  assert.deepEqual(
    getCheckoutSessionAction({ id: 'cs_complete', status: 'complete', payment_status: 'unpaid' }),
    { type: 'complete', paymentStatus: 'unpaid' }
  );
});

test('permite nova tentativa depois de falha de pagamento assíncrona', () => {
  assert.deepEqual(
    getCheckoutSessionAction(
      { id: 'cs_failed', status: 'complete', payment_status: 'unpaid' },
      'FAILED'
    ),
    { type: 'create', previousSessionId: 'cs_failed' }
  );
});

test('indica indisponibilidade quando a sessão aberta não tem URL', () => {
  assert.deepEqual(
    getCheckoutSessionAction({ id: 'cs_no_url', status: 'open', url: null }),
    { type: 'unavailable' }
  );
});
