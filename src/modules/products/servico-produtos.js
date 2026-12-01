const { sequelize, Product, StockMovement, ShipmentItem } = require('../../models/modelos');
const { toCents } = require('../../utils/dinheiro');
const AppError = require('../../utils/erro-assincrono');

const MAX_INITIAL_QUANTITY = 100000;

async function list() {
  return Product.findAll({ where: { isActive: true }, order: [['name', 'ASC']] });
}

async function listArchived() {
  return Product.findAll({ where: { isActive: false }, order: [['name', 'ASC']] });
}

async function findById(id) {
  const product = await Product.findOne({ where: { id, isActive: true } });
  if (!product) throw new AppError('Produto não encontrado.', 404);
  return product;
}

async function create(data, userId) {
  const initialQuantity = data.initialQuantity == null || data.initialQuantity === ''
    ? 0
    : Number(data.initialQuantity);
  if (
    !Number.isInteger(initialQuantity)
    || initialQuantity < 0
    || initialQuantity > MAX_INITIAL_QUANTITY
  ) {
    throw new AppError('A quantidade inicial deve ser um inteiro entre 0 e 100000.');
  }

  return sequelize.transaction(async (transaction) => {
    const product = await Product.create({
      sku: data.sku.toUpperCase(), name: data.name, category: data.category,
      manufacturer: data.manufacturer, model: data.model,
      processor: data.processor || '', graphics: data.graphics || '',
      memory: data.memory || '', storage: data.storage || '', display: data.display || '',
      description: data.description || '', imagePath: data.imagePath || null,
      minimumStock: Number(data.minimumStock), priceCents: toCents(data.price),
      quantity: initialQuantity
    }, { transaction });

    if (initialQuantity > 0) {
      await StockMovement.create({
        ProductId: product.id,
        UserId: userId,
        type: 'ENTRY',
        quantity: initialQuantity,
        balanceAfter: initialQuantity,
        note: 'Estoque inicial no cadastro do produto'
      }, { transaction });
    }

    return product;
  });
}

async function update(id, data) {
  const product = await findById(id);
  await product.update({
    sku: data.sku.toUpperCase(), name: data.name, category: data.category,
    manufacturer: data.manufacturer, model: data.model,
    processor: data.processor || '', graphics: data.graphics || '',
    memory: data.memory || '', storage: data.storage || '', display: data.display || '',
    description: data.description || '', imagePath: data.imagePath || null,
    minimumStock: Number(data.minimumStock), priceCents: toCents(data.price)
  });
  return product;
}

async function archive(id) {
  const product = await findById(id);
  await product.update({ isActive: false });
  return product;
}

async function deleteArchived(id) {
  return sequelize.transaction(async (transaction) => {
    const product = await Product.findByPk(id, { transaction });
    if (!product) throw new AppError('Produto não encontrado.', 404);
    if (product.isActive) {
      throw new AppError('Arquive o produto antes de excluí-lo permanentemente.', 409);
    }

    const movementCount = await StockMovement.count({
      where: { ProductId: product.id },
      transaction
    });
    const shipmentItemCount = await ShipmentItem.count({
      where: { ProductId: product.id },
      transaction
    });
    if (movementCount > 0 || shipmentItemCount > 0) {
      throw new AppError(
        'Não é possível excluir: o produto possui histórico de estoque ou expedições vinculadas.',
        409
      );
    }

    await product.destroy({ transaction });
  });
}

module.exports = { list, listArchived, findById, create, update, archive, deleteArchived };
