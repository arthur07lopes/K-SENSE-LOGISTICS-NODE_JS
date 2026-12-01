const path = require('node:path');

const projectRoot = path.resolve(__dirname, '../..');
const port = Number(process.env.PORT || 3000);
const sessionSecret = process.env.SESSION_SECRET || '';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT precisa ser um numero entre 1 e 65535.');
}

if (sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET precisa ter pelo menos 32 caracteres. Configure o arquivo .env.');
}

const stripeSecretKey = process.env.STRIPE_SECRET_KEY || '';
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

if (stripeSecretKey && !/^(sk|rk)_test_/.test(stripeSecretKey)) {
  throw new Error('Este projeto aceita somente chaves Stripe de teste iniciadas por sk_test_ ou rk_test_.');
}

module.exports = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port,
  appBaseUrl: (process.env.APP_BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  sessionSecret,
  databaseStorage: path.resolve(projectRoot, process.env.DATABASE_STORAGE || 'storage/k-sense.sqlite'),
  sessionDatabase: path.resolve(projectRoot, process.env.SESSION_DATABASE || 'storage/sessions.sqlite'),
  stripeSecretKey,
  stripeWebhookSecret,
  stripeCurrency: (process.env.STRIPE_CURRENCY || 'brl').toLowerCase()
});
