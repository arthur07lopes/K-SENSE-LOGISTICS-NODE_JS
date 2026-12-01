const router = require('express').Router();
const controller = require('./controlador-expedicoes');
const { draftRules } = require('./validadores-expedicoes');
const validate = require('../../middlewares/validacao');

router.get('/new', controller.newForm);
router.post('/preview', draftRules, validate('/shipments/new'), controller.preview);
router.post('/confirm', controller.confirm);
router.post('/:id/checkout', controller.retryCheckout);
router.get('/:id/receipt', controller.receipt);
router.get('/:id/payment-status', controller.paymentStatus);
router.get('/:id', controller.details);

module.exports = router;
