const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const sessionMiddleware = require('./config/sessao');
const { createToken, verifyToken } = require('./middlewares/protecao-csrf');
const exposeLocals = require('./middlewares/variaveis-locais');
const { requireAuth } = require('./middlewares/autenticacao');
const { notFound, errorHandler } = require('./middlewares/tratamento-erros');
const paymentController = require('./modules/payments/controlador-pagamentos');

const app = express();
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'https:', 'data:'],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      formAction: ["'self'", 'https://checkout.stripe.com'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: null
    }
  }
}));

app.use('/assets', express.static(path.join(__dirname, '../public/assets'), { maxAge: '1d' }));
app.use('/css', express.static(path.join(__dirname, '../public/css')));
app.use('/js', express.static(path.join(__dirname, '../public/js')));
app.use(sessionMiddleware);

// O webhook precisa receber o corpo original. Esta rota fica antes dos parsers JSON.
app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), paymentController.webhook);

app.use(express.urlencoded({ extended: true, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(createToken);
app.use(exposeLocals);
app.use(verifyToken);

app.get('/', (req, res) => res.redirect(req.session.user ? '/dashboard' : '/login'));
app.use('/', require('./modules/auth/rotas-autenticacao'));
app.use(requireAuth);
app.use('/payments', require('./modules/payments/rotas-pagamentos'));
app.use('/dashboard', require('./modules/dashboard/rotas-painel'));
app.use('/products', require('./modules/products/rotas-produtos'));
app.use('/inventory', require('./modules/inventory/rotas-estoque'));
app.use('/companies', require('./modules/companies/rotas-empresas'));
app.use('/shipments', require('./modules/shipments/rotas-expedicoes'));

app.use('/api/v1', require('./modules/api/rotas-api'));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
