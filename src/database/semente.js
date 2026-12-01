require('dotenv').config();

const { sequelize, Company, Product } = require('../models/modelos');

const companies = [
  {
    name: 'KaBuM!',
    slug: 'kabum',
    website: 'https://www.kabum.com.br',
    description: 'Destino demonstrativo de varejo de tecnologia.'
  },
  {
    name: 'Pichau',
    slug: 'pichau',
    website: 'https://www.pichau.com.br',
    description: 'Destino demonstrativo de hardware e computadores.'
  },
  {
    name: 'Rise Mode',
    slug: 'rise-mode',
    website: 'https://www.risemode.com',
    description: 'Destino demonstrativo de componentes e acessorios.'
  },
  {
    name: 'Acer',
    slug: 'acer',
    website: 'https://www.acer.com/br-pt',
    description: 'Destino demonstrativo da marca Acer.'
  },
  {
    name: 'Lenovo',
    slug: 'lenovo',
    website: 'https://www.lenovo.com/br/pt/',
    description: 'Destino demonstrativo da marca Lenovo.'
  },
  {
    name: 'Dell',
    slug: 'dell',
    website: 'https://www.dell.com/pt-br',
    description: 'Destino demonstrativo da marca Dell.'
  },
  {
    name: 'ASUS',
    slug: 'asus',
    website: 'https://www.asus.com/br/',
    description: 'Destino demonstrativo da marca ASUS.'
  }
];

async function seed() {
  await sequelize.authenticate();
  await sequelize.sync();
  for (const company of companies) {
    await Company.findOrCreate({ where: { slug: company.slug }, defaults: company });
  }

  await Product.findOrCreate({
    where: { sku: 'KS-DEMO-001' },
    defaults: {
      sku: 'KS-DEMO-001', name: 'Notebook Gamer de Demonstração',
      category: 'Notebook', manufacturer: 'Fabricante demonstrativo', model: 'KS-Performance 01',
      processor: 'CPU de demonstração', graphics: 'GPU de demonstração',
      memory: '16 GB', storage: '1 TB SSD', display: '15,6 polegadas',
      description: 'Registro fictício para testar o fluxo do estoque.',
      priceCents: 749990, quantity: 0, minimumStock: 3
    }
  });
  console.log('Dados demonstrativos preparados.');
}

if (require.main === module) {
  seed().then(() => sequelize.close()).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = seed;
