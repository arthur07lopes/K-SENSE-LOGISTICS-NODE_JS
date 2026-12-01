const fs = require('node:fs');
const path = require('node:path');
const { Sequelize } = require('sequelize');
const env = require('./ambiente');

fs.mkdirSync(path.dirname(env.databaseStorage), { recursive: true });

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: env.databaseStorage,
  logging: false,
  define: {
    underscored: true,
    timestamps: true
  }
});

module.exports = sequelize;
