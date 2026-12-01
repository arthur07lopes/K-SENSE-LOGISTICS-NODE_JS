const service = require('./servico-estoque');
const { Product } = require('../../models/modelos');

async function index(req, res, next) {
  try {
    const [products, movements] = await Promise.all([
      Product.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
      service.listMovements()
    ]);
    res.render('inventory/lista', { pageTitle: 'Estoque e movimentações', products, movements });
  } catch (error) { next(error); }
}

async function createMovement(req, res, next) {
  try {
    await service.createMovement({ ...req.body, userId: req.session.user.id });
    req.session.flash = { type: 'success', message: 'Movimentação registrada e saldo atualizado.' };
    res.redirect('/inventory');
  } catch (error) {
    if (!error.status) return next(error);
    req.session.flash = { type: 'error', message: error.message };
    res.redirect('/inventory');
  }
}

module.exports = { index, createMovement };
