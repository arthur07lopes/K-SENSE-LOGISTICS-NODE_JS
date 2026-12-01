const { body } = require('express-validator');

const draftRules = [
  body('companyId').isInt({ min: 1 }).withMessage('Selecione a empresa destinatária.'),
  body('items').isArray({ min: 1, max: 30 }).withMessage('Adicione pelo menos um produto.'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('Produto inválido.'),
  body('items.*.quantity').isInt({ min: 0, max: 10000 }).withMessage('Quantidade inválida.')
];

module.exports = { draftRules };
