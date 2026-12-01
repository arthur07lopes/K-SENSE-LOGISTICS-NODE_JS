function getCheckoutSessionAction(session, paymentStatus) {
  if (!session) return { type: 'create', previousSessionId: null };
  if (session.status === 'open') {
    return session.url
      ? { type: 'reuse', url: session.url }
      : { type: 'unavailable' };
  }
  if (session.status === 'expired') {
    return { type: 'create', previousSessionId: session.id };
  }
  if (session.status === 'complete') {
    if (paymentStatus === 'FAILED' && session.payment_status !== 'paid') {
      return { type: 'create', previousSessionId: session.id };
    }
    return { type: 'complete', paymentStatus: session.payment_status };
  }

  throw new Error(`Status inesperado de sessão Stripe: ${session.status}`);
}

function getCheckoutIdempotencyKey(paymentId, attemptId) {
  return `ksense-payment-${paymentId}-${attemptId}`;
}

module.exports = { getCheckoutSessionAction, getCheckoutIdempotencyKey };
