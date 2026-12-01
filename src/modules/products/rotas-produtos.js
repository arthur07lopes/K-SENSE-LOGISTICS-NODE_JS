const router = require('express').Router();
const controller = require('./controlador-produtos');
const { productRules } = require('./validadores-produtos');
const validate = require('../../middlewares/validacao');

router.get('/', controller.index);
router.get('/archived', controller.archived);
router.get('/new', controller.newForm);
router.post('/', productRules, validate('/products/new'), controller.create);
router.post('/:id/delete', controller.deleteArchived);
router.get('/:id/edit', controller.editForm);
router.post('/:id', productRules, validate((req) => `/products/${req.params.id}/edit`), controller.update);
router.post('/:id/archive', controller.archive);

module.exports = router;
