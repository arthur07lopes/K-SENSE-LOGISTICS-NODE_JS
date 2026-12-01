const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const databasePath = path.join(os.tmpdir(), `k-sense-products-${process.pid}.sqlite`);
process.env.DATABASE_STORAGE = databasePath;
process.env.SESSION_SECRET = 'test-session-secret-with-more-than-32-characters';

const {
  sequelize,
  User,
  Product,
  StockMovement,
  Company,
  Shipment,
  ShipmentItem
} = require('../src/models/modelos');
const {
  create,
  archive,
  listArchived,
  deleteArchived
} = require('../src/modules/products/servico-produtos');

async function createProduct(userId, suffix, initialQuantity = '0') {
  return create({
    sku: `TEST-ARCHIVE-${suffix}`,
    name: `Produto arquivado ${suffix}`,
    category: 'Hardware',
    manufacturer: 'Fabricante',
    model: `Modelo ${suffix}`,
    price: '10.00',
    minimumStock: '2',
    initialQuantity
  }, userId);
}

test('salva a quantidade inicial e registra a entrada no histórico', async () => {
  await sequelize.sync();
  const user = await User.create({
    name: 'Operador de teste',
    email: `products-test-${process.pid}@example.test`,
    passwordHash: 'not-a-real-password'
  });

  const product = await create({
    sku: 'TEST-STOCK-001',
    name: 'Produto de teste',
    category: 'Hardware',
    manufacturer: 'Fabricante',
    model: 'Modelo 1',
    price: '10.00',
    minimumStock: '2',
    initialQuantity: '8'
  }, user.id);
  const movement = await StockMovement.findOne({ where: { ProductId: product.id } });

  assert.equal(product.quantity, 8);
  assert.equal(movement.type, 'ENTRY');
  assert.equal(movement.quantity, 8);
  assert.equal(movement.balanceAfter, 8);
  assert.equal(movement.UserId, user.id);
});

test('usa saldo zero quando a quantidade inicial não é informada', async () => {
  await sequelize.sync();
  const user = await User.findOne();
  const product = await create({
    sku: 'TEST-STOCK-002',
    name: 'Produto sem saldo inicial',
    category: 'Hardware',
    manufacturer: 'Fabricante',
    model: 'Modelo 2',
    price: '10.00',
    minimumStock: '2'
  }, user.id);

  assert.equal(product.quantity, 0);
  assert.equal(await StockMovement.count({ where: { ProductId: product.id } }), 0);
});

test('rejeita quantidade inicial inválida', async () => {
  await assert.rejects(
    create({
      sku: 'TEST-STOCK-003',
      initialQuantity: '1.5'
    }, 1),
    /quantidade inicial/
  );
});

test('lista produtos arquivados e permite excluir permanentemente sem histórico', async () => {
  await sequelize.sync();
  const user = await User.findOne();
  const archivedProduct = await createProduct(user.id, 'DELETE');
  await archive(archivedProduct.id);

  const archived = await listArchived();
  assert.ok(archived.some((product) => product.id === archivedProduct.id));

  await deleteArchived(archivedProduct.id);
  assert.equal(await Product.findByPk(archivedProduct.id), null);
});

test('impede excluir produto ativo ou produto com movimentação de estoque', async () => {
  await sequelize.sync();
  const user = await User.findOne();
  const archivedProduct = await createProduct(user.id, 'HISTORY', '3');

  await assert.rejects(
    deleteArchived(archivedProduct.id),
    (error) => error.status === 409 && /Arquive/.test(error.message)
  );
  await archive(archivedProduct.id);
  await assert.rejects(
    deleteArchived(archivedProduct.id),
    (error) => error.status === 409 && /histórico/.test(error.message)
  );
  assert.ok(await Product.findByPk(archivedProduct.id));
});

test('impede excluir produto referenciado por uma expedição', async () => {
  await sequelize.sync();
  const user = await User.findOne();
  const product = await createProduct(user.id, 'SHIPMENT');
  const company = await Company.create({
    name: 'Empresa de teste',
    slug: `empresa-teste-${process.pid}`,
    website: 'https://example.test',
    description: 'Destino de teste'
  });
  const shipment = await Shipment.create({
    reference: `TEST-${process.pid}`,
    destinationNameSnapshot: company.name,
    destinationWebsiteSnapshot: company.website,
    CompanyId: company.id,
    UserId: user.id
  });
  await ShipmentItem.create({
    ShipmentId: shipment.id,
    ProductId: product.id,
    skuSnapshot: product.sku,
    nameSnapshot: product.name,
    specificationsSnapshot: 'Item de teste',
    quantity: 1,
    unitPriceCents: 1000,
    subtotalCents: 1000
  });
  await archive(product.id);

  await assert.rejects(
    deleteArchived(product.id),
    (error) => error.status === 409 && /expedições/.test(error.message)
  );
  assert.ok(await Product.findByPk(product.id));
  assert.equal(await ShipmentItem.count({ where: { ProductId: product.id } }), 1);
});

test.after(async () => {
  await sequelize.close();
  await fs.rm(databasePath, { force: true });
  await fs.rm(`${databasePath}-journal`, { force: true });
});
