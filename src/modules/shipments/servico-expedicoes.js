const crypto = require('node:crypto');
const { sequelize, Company, Product, Shipment, ShipmentItem, StockMovement, Payment } = require('../../models/modelos');
const AppError = require('../../utils/erro-assincrono');

function buildSpecifications(product) {
  return [
    `Fabricante: ${product.manufacturer}`,
    `Modelo: ${product.model}`,
    `Processador: ${product.processor || 'Não informado'}`,
    `Gráficos: ${product.graphics || 'Não informado'}`,
    `Memória: ${product.memory || 'Não informado'}`,
    `Armazenamento: ${product.storage || 'Não informado'}`,
    `Tela: ${product.display || 'Não informado'}`
  ].join('\n');
}

async function buildDraft({ companyId, items }) {
  const company = await Company.findOne({ where: { id: companyId, isActive: true } });
  if (!company) throw new AppError('A empresa selecionada não está disponível.', 404);

  const consolidated = new Map();
  for (const item of items) {
    const id = Number(item.productId);
    const quantity = Number(item.quantity);
    if (quantity > 0) consolidated.set(id, (consolidated.get(id) || 0) + quantity);
  }

  if (consolidated.size === 0) {
    throw new AppError('Informe a quantidade de pelo menos um item da expedição.');
  }

  const draftItems = [];
  let totalCents = 0;
  for (const [productId, quantity] of consolidated) {
    const product = await Product.findOne({ where: { id: productId, isActive: true } });
    if (!product) throw new AppError('Um dos produtos não está mais disponível.', 404);
    if (quantity > product.quantity) throw new AppError(`Saldo insuficiente para ${product.name}.`, 409);
    const subtotalCents = product.priceCents * quantity;
    totalCents += subtotalCents;
    draftItems.push({
      productId: product.id, sku: product.sku, name: product.name,
      specifications: buildSpecifications(product), quantity,
      unitPriceCents: product.priceCents, subtotalCents
    });
  }

  return {
    company: { id: company.id, name: company.name, website: company.website },
    items: draftItems,
    totalCents
  };
}

async function confirmDraft({ draft, userId }) {
  if (!draft || !Array.isArray(draft.items) || draft.items.length === 0) {
    throw new AppError('A revisão da expedição expirou. Prepare uma nova revisão.', 400);
  }

  return sequelize.transaction(async (transaction) => {
    const company = await Company.findOne({ where: { id: draft.company.id, isActive: true }, transaction });
    if (!company) throw new AppError('A empresa de destino não está disponível.', 404);

    const datePart = Date.now().toString(36).toUpperCase();
    const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
    const reference = `KS-${datePart}-${randomPart}`;
    const shipment = await Shipment.create({
      reference, status: 'PAYMENT_PENDING', totalCents: 0,
      destinationNameSnapshot: company.name,
      destinationWebsiteSnapshot: company.website,
      CompanyId: company.id, UserId: userId
    }, { transaction });

    let totalCents = 0;
    for (const item of draft.items) {
      const product = await Product.findOne({ where: { id: item.productId, isActive: true }, transaction });
      if (!product || product.quantity < item.quantity) {
        throw new AppError(`O estoque de ${item.name} mudou. Atualize a pré-visualização.`, 409);
      }

      const balanceAfter = product.quantity - item.quantity;
      await product.update({ quantity: balanceAfter }, { transaction });
      await ShipmentItem.create({
        ShipmentId: shipment.id, ProductId: product.id,
        skuSnapshot: item.sku, nameSnapshot: item.name,
        specificationsSnapshot: item.specifications,
        quantity: item.quantity, unitPriceCents: item.unitPriceCents,
        subtotalCents: item.subtotalCents
      }, { transaction });
      await StockMovement.create({
        ProductId: product.id, UserId: userId,
        type: 'SHIPMENT', quantity: item.quantity,
        balanceAfter, note: `Expedição ${reference}`
      }, { transaction });
      totalCents += item.subtotalCents;
    }

    await shipment.update({ totalCents }, { transaction });
    return shipment;
  });
}

async function abortPendingShipment({ shipmentId, userId }) {
  return sequelize.transaction(async (transaction) => {
    const shipment = await Shipment.findOne({
      where: { id: shipmentId, UserId: userId },
      include: [{ model: ShipmentItem, as: 'items' }, Payment],
      transaction
    });
    if (!shipment) throw new AppError('Expedição não encontrada.', 404);
    if (shipment.status === 'DEMO_CONFIRMED' || shipment.Payment?.status === 'PAID') {
      throw new AppError('A expedição já foi paga e não pode ser revertida por esta operação.', 409);
    }
    if (shipment.status !== 'PAYMENT_PENDING') return shipment;

    for (const item of shipment.items) {
      const product = await Product.findByPk(item.ProductId, { transaction });
      if (!product) {
        throw new AppError(`Não foi possível restaurar o estoque de ${item.nameSnapshot}.`, 409);
      }

      const balanceAfter = product.quantity + item.quantity;
      await product.update({ quantity: balanceAfter }, { transaction });
      await StockMovement.create({
        ProductId: product.id,
        UserId: userId,
        type: 'ENTRY',
        quantity: item.quantity,
        balanceAfter,
        note: `Estorno de expedição ${shipment.reference} por falha no pagamento`
      }, { transaction });
    }

    await shipment.update({ status: 'PAYMENT_FAILED' }, { transaction });
    if (shipment.Payment) {
      await shipment.Payment.update({ status: 'FAILED' }, { transaction });
    }
    return shipment;
  });
}

async function findShipment(id, userId) {
  const shipment = await Shipment.findOne({
    where: { id, UserId: userId },
    include: [Company, Payment, { model: ShipmentItem, as: 'items', include: [Product] }]
  });
  if (!shipment) throw new AppError('Expedição não encontrada.', 404);
  return shipment;
}

async function listShipments(userId) {
  return Shipment.findAll({
    where: { UserId: userId },
    include: [Payment],
    order: [['createdAt', 'DESC']]
  });
}

module.exports = {
  buildDraft,
  confirmDraft,
  abortPendingShipment,
  findShipment,
  listShipments
};
