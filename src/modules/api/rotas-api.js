const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { Product, Company } = require('../../models/modelos');
const inventoryService = require('../inventory/servico-estoque');

router.get('/status', (req, res) => {
  res.json({ application: 'K-SENSE LOGISTICS', status: 'online', mode: 'demonstration' });
});

router.get('/products', async (req, res, next) => {
  try {
    const products = await Product.findAll({
      where: { isActive: true },
      attributes: ['id', 'sku', 'name', 'category', 'quantity', 'minimumStock', 'priceCents'],
      order: [['name', 'ASC']]
    });
    res.json({ data: products });
  } catch (error) { next(error); }
});

router.post('/stock-movements', [
  body('productId').isInt({ min: 1 }),
  body('type').isIn(['ENTRY', 'EXIT']),
  body('quantity').isInt({ min: 1, max: 100000 }),
  body('note').trim().isLength({ min: 3, max: 240 })
], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array().map((item) => item.msg) });
  }
  try {
    const movement = await inventoryService.createMovement({
      ...req.body, userId: req.session.user.id
    });
    res.status(201).json({ data: movement });
  } catch (error) { next(error); }
});

router.get('/companies', async (req, res, next) => {
  try {
    const companies = await Company.findAll({
      where: { isActive: true },
      attributes: ['id', 'name', 'slug', 'website'],
      order: [['name', 'ASC']]
    });
    res.json({ data: companies });
  } catch (error) { next(error); }
});

module.exports = router;
