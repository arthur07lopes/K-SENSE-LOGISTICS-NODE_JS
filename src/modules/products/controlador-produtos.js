const service = require('./servico-produtos');
const { formatMoney } = require('../../utils/dinheiro');
const { officialLogos } = require('../companies/catalogo-empresas');

const manufacturerBrands = Object.freeze([
  { name: 'Acer', slug: 'acer', mark: 'ACER' },
  { name: 'ASUS', slug: 'asus', mark: 'ASUS' },
  { name: 'Dell', slug: 'dell', mark: 'DELL' },
  { name: 'KaBuM!', slug: 'kabum', mark: 'KA' },
  { name: 'Lenovo', slug: 'lenovo', mark: 'LEN' },
  { name: 'Rise Mode', slug: 'rise-mode', mark: 'RISE' }
].map((brand) => Object.freeze({ ...brand, logoUrl: officialLogos[brand.slug] })));

async function index(req, res, next) {
  try {
    const products = await service.list();
    res.render('products/lista', { pageTitle: 'Produtos', products, formatMoney });
  } catch (error) { next(error); }
}

async function archived(req, res, next) {
  try {
    const products = await service.listArchived();
    res.render('products/arquivados', { pageTitle: 'Produtos arquivados', products });
  } catch (error) { next(error); }
}

function newForm(req, res) {
  const errors = req.session.validationErrors || [];
  const formData = req.session.formData || {};
  delete req.session.validationErrors;
  delete req.session.formData;
  res.render('products/formulario', {
    pageTitle: 'Novo produto', product: null, errors, formData, manufacturerBrands
  });
}

async function create(req, res, next) {
  try {
    await service.create(req.body, req.session.user.id);
    req.session.flash = {
      type: 'success',
      message: 'Produto cadastrado com o saldo inicial registrado no histórico de estoque.'
    };
    res.redirect('/products');
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      req.session.flash = { type: 'error', message: 'Este SKU já está cadastrado.' };
      return res.redirect('/products/new');
    }
    next(error);
  }
}

async function editForm(req, res, next) {
  try {
    const product = await service.findById(req.params.id);
    const errors = req.session.validationErrors || [];
    const formData = req.session.formData || null;
    delete req.session.validationErrors;
    delete req.session.formData;
    res.render('products/formulario', {
      pageTitle: 'Editar produto', product, errors, formData, manufacturerBrands
    });
  } catch (error) { next(error); }
}

async function update(req, res, next) {
  try {
    await service.update(req.params.id, req.body);
    req.session.flash = { type: 'success', message: 'Cadastro do produto atualizado.' };
    res.redirect('/products');
  } catch (error) {
    if (error.status === 404) return next(error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      req.session.flash = { type: 'error', message: 'O SKU informado pertence a outro produto.' };
      return res.redirect(`/products/${req.params.id}/edit`);
    }
    next(error);
  }
}

async function archive(req, res, next) {
  try {
    await service.archive(req.params.id);
    req.session.flash = { type: 'success', message: 'Produto arquivado. O histórico foi preservado.' };
    res.redirect('/products');
  } catch (error) { next(error); }
}

async function deleteArchived(req, res, next) {
  try {
    await service.deleteArchived(req.params.id);
    req.session.flash = { type: 'success', message: 'Produto excluído permanentemente.' };
    res.redirect('/products/archived');
  } catch (error) {
    if (!error.status) return next(error);
    req.session.flash = { type: 'error', message: error.message };
    res.redirect('/products/archived');
  }
}

module.exports = { index, archived, newForm, create, editForm, update, archive, deleteArchived };
