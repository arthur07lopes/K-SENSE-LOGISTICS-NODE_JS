const service = require('./servico-pagamentos');
const shipmentsService = require('../shipments/servico-expedicoes');
const { formatMoney } = require('../../utils/dinheiro');
const {
  isStripeApiEnabled,
  isStripeEnabled
} = require('../../config/configuracao-stripe');

function result(req, res) {
  const cancelled = req.query.status === 'cancelled';
  res.render('payments/resultado', {
    pageTitle: 'Retorno do pagamento',
    message: cancelled
      ? 'O checkout foi cancelado. Nenhum pagamento foi confirmado.'
      : 'Você retornou do checkout. A confirmação depende do webhook validado pelo servidor.',
    stripeEnabled: isStripeEnabled
  });
}

async function history(req, res, next) {
  try {
    const userId = req.session.user.id;
    let records = await shipmentsService.listShipments(userId);
    let reconciliationUnavailable = false;

    if (isStripeApiEnabled) {
      const pendingPayments = records.filter((shipment) => (
        shipment.status === 'PAYMENT_PENDING'
        && ['PENDING', 'PAID'].includes(shipment.Payment?.status)
        && shipment.Payment.stripeSessionId
      ));

      for (let index = 0; index < pendingPayments.length; index += 5) {
        const batch = pendingPayments.slice(index, index + 5);
        const results = await Promise.allSettled(batch.map((shipment) => (
          service.reconcilePaidCheckout(shipment.id, userId)
        )));
        results.forEach((result, resultIndex) => {
          if (result.status === 'rejected') {
            reconciliationUnavailable = true;
            const error = result.reason;
            console.error(
              `Não foi possível reconciliar o pagamento da expedição ${batch[resultIndex].reference}:`,
              error instanceof Error ? error.message : String(error),
              error && error.requestId ? error.requestId : ''
            );
          }
        });
      }

      if (pendingPayments.length) {
        records = await shipmentsService.listShipments(userId);
      }
    }

    const filter = ['completed', 'not-completed'].includes(req.query.status)
      ? req.query.status
      : 'all';
    const shipments = records.map((shipment) => {
      const completed = shipment.status === 'DEMO_CONFIRMED'
        && shipment.Payment?.status === 'PAID';
      const failed = shipment.status === 'PAYMENT_FAILED'
        || shipment.Payment?.status === 'FAILED';
      return {
        shipment,
        completed,
        state: completed ? 'completed' : (failed ? 'failed' : 'pending')
      };
    });
    const visibleShipments = shipments.filter(({ completed }) => (
      filter === 'all'
      || (filter === 'completed' && completed)
      || (filter === 'not-completed' && !completed)
    ));

    res.render('payments/historico', {
      pageTitle: 'Histórico de pagamentos',
      shipments: visibleShipments,
      filter,
      reconciliationUnavailable,
      counts: {
        all: shipments.length,
        completed: shipments.filter(({ completed }) => completed).length,
        notCompleted: shipments.filter(({ completed }) => !completed).length
      },
      formatMoney
    });
  } catch (error) { next(error); }
}

async function webhook(req, res) {
  try {
    await service.processWebhook(req.body, req.get('stripe-signature'));
    res.sendStatus(200);
  } catch (error) {
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;
    if (status >= 500 || status === 409) {
      console.error('Falha ao processar webhook Stripe:', error.message);
    }
    res.sendStatus(status);
  }
}

module.exports = {
  result,
  webhook,
  history
};
