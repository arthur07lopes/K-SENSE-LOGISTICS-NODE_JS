const router = require('express').Router();

const controller = require('./controlador-pagamentos');

router.get('/', controller.history);

// Resultado do pagamento
router.get('/result', controller.result);

module.exports = router;