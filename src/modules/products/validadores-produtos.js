const { body, param } = require('express-validator');

const localImagePath = /^\/assets\/products\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|avif)$/i;

function isAllowedImageSource(value) {
  if (typeof value !== 'string' || value.length > 240) return false;
  if (localImagePath.test(value)) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const productRules = [
  body('sku')
    .trim()
    .isLength({ min: 2, max: 40 })
    .withMessage('O SKU deve ter entre 2 e 40 caracteres.'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 140 })
    .withMessage('Informe o nome do produto.'),
  body('category')
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Informe uma categoria.'),
  body('manufacturer')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Informe o fabricante.'),
  body('model')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Informe o modelo.'),
  body('price')
    .custom((value) => {
      const normalized = String(value).replace(',', '.');
      return /^\d+(?:\.\d{1,2})?$/.test(normalized)
        && Number(normalized) <= 999999.99;
    })
    .withMessage('O preço deve estar entre R$ 0,00 e R$ 999.999,99, com no máximo duas casas decimais.'),
  body('minimumStock')
    .isInt({ min: 0, max: 100000 })
    .withMessage('Estoque mínimo inválido.'),
  body('initialQuantity')
    .optional()
    .isInt({ min: 0, max: 100000 })
    .withMessage('A quantidade inicial deve ser um inteiro entre 0 e 100000.'),
  body('imagePath')
    .trim()
    .optional({ values: 'falsy' })
    .custom(isAllowedImageSource)
    .withMessage('Use um caminho local em /assets/products/ ou uma URL HTTPS válida de imagem.'),
  param('id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Identificador inválido.')
];

module.exports = { productRules, isAllowedImageSource };
