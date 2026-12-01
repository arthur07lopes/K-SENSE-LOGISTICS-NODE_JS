const test = require('node:test');
const assert = require('node:assert/strict');
const { toCents } = require('../src/utils/dinheiro');

test('converte reais inteiros e decimais em centavos', () => {
  assert.equal(toCents('123.45'), 12345);
  assert.equal(toCents('8'), 800);
  assert.equal(toCents('12,90'), 1290);
  assert.equal(toCents('0.05'), 5);
});

test('não cria erro de arredondamento binário e rejeita mais de duas casas', () => {
  assert.equal(toCents('1.05'), 105);
  assert.throws(() => toCents('1.005'), /no máximo duas casas/);
});

test('rejeita valor negativo, texto e valor fora do limite seguro', () => {
  assert.throws(() => toCents('-1'), /preço válido/);
  assert.throws(() => toCents('texto'), /preço válido/);
  assert.throws(() => toCents('999999999999999999999999'), /limite seguro/);
});
