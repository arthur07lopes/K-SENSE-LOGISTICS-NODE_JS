const service = require('./servico-expedicoes');
const { Company, Product } = require('../../models/modelos');
const { formatMoney } = require('../../utils/dinheiro');
const paymentsService = require('../payments/servico-pagamentos');
const { createShipmentDocument } = require('./documento-expedicao-pdf');

async function newForm(req, res, next) {
  try {
    const [companies, products] = await Promise.all([
      Company.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
      Product.findAll({
        where: {
          isActive: true,
          quantity: { [require('sequelize').Op.gt]: 0 }
        },
        order: [['name', 'ASC']]
      })
    ]);
    res.render('shipments/nova', { pageTitle: 'Nova expedição', companies, products });
  } catch (error) { next(error); }
}

async function preview(req, res, next) {
  try {
    const draft = await service.buildDraft(req.body);
    req.session.shipmentDraft = draft;
    res.render('shipments/previa', { pageTitle: 'Revisar expedição', draft, formatMoney });
  } catch (error) {
    if (!error.status) return next(error);
    req.session.flash = { type: 'error', message: error.message };
    res.redirect('/shipments/new');
  }
}

async function confirm(req, res, next) {
  let shipment;
  let checkoutStarted = false;
  try {
    shipment = await service.confirmDraft({
      draft: req.session.shipmentDraft,
      userId: req.session.user.id
    });
    checkoutStarted = true;
    const checkoutUrl = await paymentsService.createCheckout(shipment.id, req.session.user.id);
    delete req.session.shipmentDraft;
    res.redirect(303, checkoutUrl);
  } catch (error) {
    if (shipment && checkoutStarted && error.preservePendingShipment) {
      req.session.flash = { type: 'error', message: error.message };
      return res.redirect(`/shipments/${shipment.id}`);
    }

    if (shipment) {
      try {
        await service.abortPendingShipment({
          shipmentId: shipment.id,
          userId: req.session.user.id
        });
      } catch (rollbackError) {
        return next(rollbackError);
      }
    }
    if (checkoutStarted) {
      if (!error.status) {
        console.error('Falha ao iniciar o checkout Stripe:', error.message, error.requestId || '');
      }
      req.session.flash = {
        type: 'error',
        message: error.status
          ? error.message
          : 'A Stripe não conseguiu iniciar o pagamento. A expedição não foi concluída e o saldo do estoque foi restaurado. Tente novamente.'
      };
      return res.redirect(`/shipments/${shipment.id}?payment=failed`);
    }
    if (!error.status) return next(error);
    req.session.flash = { type: 'error', message: error.message };
    res.redirect('/shipments/new');
  }
}

async function retryCheckout(req, res, next) {
  try {
    const checkoutUrl = await paymentsService.createCheckout(
      req.params.id,
      req.session.user.id
    );
    res.redirect(303, checkoutUrl);
  } catch (error) {
    if (error.status || error.statusCode || error.preservePendingShipment) {
      req.session.flash = {
        type: 'error',
        message: error.message || 'Não foi possível abrir o checkout. Tente novamente.'
      };
      return res.redirect(`/shipments/${req.params.id}`);
    }
    next(error);
  }
}

async function details(req, res, next) {
  try {
    const shipment = await service.findShipment(req.params.id, req.session.user.id);
    res.render('shipments/detalhes', {
      pageTitle: `Expedição ${shipment.reference}`,
      shipment,
      formatMoney,
      paymentReturn: ['processing', 'cancelled', 'failed'].includes(req.query.payment)
        ? req.query.payment
        : null
    });
  } catch (error) { next(error); }
}

async function paymentStatus(req, res, next) {
  try {
    const shipment = await service.findShipment(req.params.id, req.session.user.id);
    res.json({
      shipmentStatus: shipment.status,
      paymentStatus: shipment.Payment?.status || 'PENDING',
      receiptAvailable: shipment.status === 'DEMO_CONFIRMED'
        && shipment.Payment?.status === 'PAID'
    });
  } catch (error) { next(error); }
}

async function receipt(req, res, next) {
  try {
    const shipment = await service.findShipment(req.params.id, req.session.user.id);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${shipment.reference}-documento-demonstrativo.pdf"`
    );
    createShipmentDocument(shipment, formatMoney).pipe(res);
  } catch (error) { next(error); }
}

module.exports = {
  newForm,
  preview,
  confirm,
  retryCheckout,
  details,
  paymentStatus,
  receipt
};
