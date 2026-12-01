const test = require('node:test');
const assert = require('node:assert/strict');
const { validationResult } = require('express-validator');
const { productRules } = require('../src/modules/products/validadores-produtos');

async function validateProductPrice(price) {
  const req = {
    body: {
      sku: 'KS-TEST',
      name: 'Produto de teste',
      category: 'Hardware',
      manufacturer: 'Fabricante',
      model: 'Modelo',
      price,
      minimumStock: '1',
      initialQuantity: '0',
      imagePath: ''
    },
    params: {}
  };

  await Promise.all(productRules.map((rule) => rule.run(req)));
  return validationResult(req).array().map((error) => error.path);
}

test('accepts product prices with at most two decimal places', async () => {
  assert.deepEqual(await validateProductPrice('123.45'), []);
  assert.deepEqual(await validateProductPrice('123'), []);
});

test('rejects product prices that toCents cannot safely parse', async () => {
  assert.deepEqual(await validateProductPrice('123.456'), ['price']);
  assert.deepEqual(await validateProductPrice('1e3'), ['price']);
  assert.deepEqual(await validateProductPrice('-1'), ['price']);
});
