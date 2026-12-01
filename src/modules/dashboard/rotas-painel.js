const router = require('express').Router();
const controller = require('./controlador-painel');
router.get('/', controller.index);
module.exports = router;
