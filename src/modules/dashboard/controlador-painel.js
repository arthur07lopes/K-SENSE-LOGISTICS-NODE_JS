const { Product, Company, Shipment, StockMovement } = require('../../models/modelos');

async function index(req, res, next) {
  try {
    const [productCount, companyCount, shipmentCount, recentMovements, products] = await Promise.all([
      Product.count({ where: { isActive: true } }),
      Company.count({ where: { isActive: true } }),
      Shipment.count(),
      StockMovement.findAll({ include: [Product], order: [['createdAt', 'DESC']], limit: 6 }),
      Product.findAll({ where: { isActive: true }, attributes: ['quantity', 'minimumStock'] })
    ]);
    const lowStockCount = products.filter((product) => product.quantity <= product.minimumStock).length;

    res.render('dashboard/painel', {
      pageTitle: 'Painel de operações',
      metrics: { productCount, companyCount, shipmentCount, lowStockCount },
      recentMovements
    });
  } catch (error) { next(error); }
}

module.exports = { index };
