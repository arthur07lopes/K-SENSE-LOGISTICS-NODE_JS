const router = require('express').Router();
const controller = require('./controlador-autenticacao');
const { registerRules, loginRules } = require('./validadores-autenticacao');
const { redirectIfAuthenticated } = require('../../middlewares/autenticacao');
const validate = require('../../middlewares/validacao');

router.get('/register', redirectIfAuthenticated, controller.showRegister);
router.post('/register', redirectIfAuthenticated, registerRules, validate('/register'), controller.register);
router.get('/login', redirectIfAuthenticated, controller.showLogin);
router.post('/login', redirectIfAuthenticated, loginRules, validate('/login'), controller.login);
router.post('/logout', controller.logout);

module.exports = router;
