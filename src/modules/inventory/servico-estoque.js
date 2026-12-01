const { sequelize, Product, StockMovement } = require('../../models/modelos');
const AppError = require('../../utils/erro-assincrono');

async function listMovements() {
  return StockMovement.findAll({
    include: [Product], order: [['createdAt', 'DESC']], limit: 100
  });
}

async function createMovement({ productId, userId, type, quantity, note }) {
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError('A quantidade precisa ser um inteiro maior que zero.');
  }
  if (!['ENTRY', 'EXIT'].includes(type)) throw new AppError('Tipo de movimentação inválido.');

  return sequelize.transaction(async (transaction) => {
    const product = await Product.findOne({ where: { id: productId, isActive: true }, transaction });
    if (!product) throw new AppError('Produto não encontrado.', 404);

    const nextBalance = type === 'ENTRY' ? product.quantity + amount : product.quantity - amount;
    if (nextBalance < 0) throw new AppError('Saldo insuficiente. O estoque não foi alterado.', 409);

    await product.update({ quantity: nextBalance }, { transaction });
    return StockMovement.create({
      ProductId: product.id, UserId: userId, type, quantity: amount,
      balanceAfter: nextBalance, note: String(note || '').trim().slice(0, 240) || 'Movimentação manual'
    }, { transaction });
  });
}

module.exports = { listMovements, createMovement };
