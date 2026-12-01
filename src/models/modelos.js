const { DataTypes } = require('sequelize');
const sequelize = require('../config/banco-de-dados');

const User = sequelize.define('User', {
  name: { type: DataTypes.STRING(80), allowNull: false },
  email: { type: DataTypes.STRING(190), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'OPERATOR' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
});

const Product = sequelize.define('Product', {
  sku: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(140), allowNull: false },
  category: { type: DataTypes.STRING(60), allowNull: false },
  manufacturer: { type: DataTypes.STRING(80), allowNull: false },
  model: { type: DataTypes.STRING(100), allowNull: false },
  processor: { type: DataTypes.STRING(140), allowNull: false, defaultValue: '' },
  graphics: { type: DataTypes.STRING(140), allowNull: false, defaultValue: '' },
  memory: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
  storage: { type: DataTypes.STRING(100), allowNull: false, defaultValue: '' },
  display: { type: DataTypes.STRING(100), allowNull: false, defaultValue: '' },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  imagePath: { type: DataTypes.STRING(240), allowNull: true },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  minimumStock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
  priceCents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, { indexes: [{ unique: true, fields: ['sku'] }] });

const Company = sequelize.define('Company', {
  name: { type: DataTypes.STRING(100), allowNull: false },
  slug: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  website: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.STRING(240), allowNull: false, defaultValue: '' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
});

const StockMovement = sequelize.define('StockMovement', {
  type: { type: DataTypes.STRING(20), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  balanceAfter: { type: DataTypes.INTEGER, allowNull: false },
  note: { type: DataTypes.STRING(240), allowNull: false }
});

const Shipment = sequelize.define('Shipment', {
  reference: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'DEMO_CONFIRMED' },
  totalCents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  destinationNameSnapshot: { type: DataTypes.STRING(100), allowNull: false },
  destinationWebsiteSnapshot: { type: DataTypes.STRING(255), allowNull: false }
});

const ShipmentItem = sequelize.define('ShipmentItem', {
  skuSnapshot: { type: DataTypes.STRING(40), allowNull: false },
  nameSnapshot: { type: DataTypes.STRING(140), allowNull: false },
  specificationsSnapshot: { type: DataTypes.TEXT, allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  unitPriceCents: { type: DataTypes.INTEGER, allowNull: false },
  subtotalCents: { type: DataTypes.INTEGER, allowNull: false }
});

const Payment = sequelize.define('Payment', {
  stripeSessionId: { type: DataTypes.STRING(255), allowNull: true, unique: true },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'PENDING' },
  amountCents: { type: DataTypes.INTEGER, allowNull: false },
  currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'brl' }
});

const WebhookEvent = sequelize.define('WebhookEvent', {
  stripeEventId: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  type: { type: DataTypes.STRING(120), allowNull: false }
});

User.hasMany(StockMovement, { foreignKey: { allowNull: false } });
StockMovement.belongsTo(User);
Product.hasMany(StockMovement, { foreignKey: { allowNull: false } });
StockMovement.belongsTo(Product);
User.hasMany(Shipment, { foreignKey: { allowNull: false } });
Shipment.belongsTo(User);
Company.hasMany(Shipment, { foreignKey: { allowNull: false } });
Shipment.belongsTo(Company);
Shipment.hasMany(ShipmentItem, { foreignKey: { allowNull: false }, as: 'items' });
ShipmentItem.belongsTo(Shipment);
Product.hasMany(ShipmentItem, { foreignKey: { allowNull: false } });
ShipmentItem.belongsTo(Product);
Shipment.hasOne(Payment, { foreignKey: { allowNull: false } });
Payment.belongsTo(Shipment);

module.exports = {
  sequelize,
  User,
  Product,
  Company,
  StockMovement,
  Shipment,
  ShipmentItem,
  Payment,
  WebhookEvent
};
