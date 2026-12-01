const router = require('express').Router();
const controller = require('./controlador-empresas');
router.get('/', controller.index);
module.exports = router;
