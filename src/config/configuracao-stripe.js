const Stripe = require('stripe');
const env = require('./ambiente');

const stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;

module.exports = {
  stripe,
  isStripeApiEnabled: Boolean(stripe),
  isStripeEnabled: Boolean(stripe && env.stripeWebhookSecret)
};
