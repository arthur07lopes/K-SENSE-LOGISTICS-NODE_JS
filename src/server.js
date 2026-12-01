require('dotenv').config();

const env = require('./config/ambiente');
const app = require('./app');
const seed = require('./database/semente');
const { sequelize } = require('./models/modelos');

async function start() {
  await seed();

  const server = app.listen(env.port, () => {
    console.log(`K-SENSE LOGISTICS em ${env.appBaseUrl}`);
    console.log('Modo demonstrativo local. Empresas cadastradas não representam parcerias ou APIs oficiais.');
  });

  const shutdown = (signal) => {
    console.log(`${signal}: encerrando servidor...`);
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Não foi possível iniciar o servidor:', error);
  process.exit(1);
});
