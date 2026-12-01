const { Company } = require('../../models/modelos');
const { officialLogos, companyDescriptions } = require('./catalogo-empresas');

async function index(req, res, next) {
  try {
    const records = await Company.findAll({ where: { isActive: true }, order: [['name', 'ASC']] });
    const companies = records.map((company) => ({
      ...company.get({ plain: true }),
      logoUrl: officialLogos[company.slug] || null,
      displayDescription: companyDescriptions[company.slug] || company.description
    }));
    res.render('companies/lista', { pageTitle: 'Empresas destinatárias', companies });
  } catch (error) { next(error); }
}

module.exports = { index };
