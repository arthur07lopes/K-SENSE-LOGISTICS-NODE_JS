const { body } = require('express-validator');

const registerRules = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Informe seu nome (2 a 80 caracteres).'),
  body('email').trim().isEmail().withMessage('Informe um e-mail válido.').normalizeEmail(),
  body('password').isLength({ min: 10, max: 72 }).withMessage('A senha deve ter entre 10 e 72 caracteres.')
    .bail()
    .custom((value) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('A senha deve ocupar no maximo 72 bytes em UTF-8 para o algoritmo de hash.'),
  body('passwordConfirm')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('As senhas precisam ser iguais.')
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Informe um e-mail válido.').normalizeEmail(),
  body('password').isString().notEmpty().withMessage('Informe sua senha.')
];

module.exports = { registerRules, loginRules };
