const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedImageSource } = require('../src/modules/products/validadores-produtos');

test('aceita caminhos locais e URLs HTTPS de imagens', () => {
  assert.equal(isAllowedImageSource('/assets/products/gpu.webp'), true);
  assert.equal(isAllowedImageSource('https://images.example.com/gpu'), true);
});

test('rejeita esquemas inseguros, credenciais e fontes inválidas', () => {
  assert.equal(isAllowedImageSource('http://images.example.com/gpu.png'), false);
  assert.equal(isAllowedImageSource('javascript:alert(1)'), false);
  assert.equal(isAllowedImageSource('https://user:pass@images.example.com/gpu.png'), false);
  assert.equal(isAllowedImageSource('//images.example.com/gpu.png'), false);
});

test('rejeita fontes com mais caracteres que o campo comporta', () => {
  assert.equal(isAllowedImageSource(`https://example.com/${'a'.repeat(240)}`), false);
});
