const router = require('express').Router();
const controller = require('./controlador-estoque');
const { body } = require('express-validator');
const validate = require('../../middlewares/validacao');

router.get('/', controller.index);
router.post('/movements', [
  body('productId').isInt({ min: 1 }).withMessage('Selecione um produto.'),
  body('type').isIn(['ENTRY', 'EXIT']).withMessage('Selecione entrada ou saída.'),
  body('quantity').isInt({ min: 1, max: 100000 }).withMessage('Informe uma quantidade válida.'),
  body('note').trim().isLength({ min: 3, max: 240 }).withMessage('Informe o motivo da movimentação.')
], validate('/inventory'), controller.createMovement);

module.exports = router;
