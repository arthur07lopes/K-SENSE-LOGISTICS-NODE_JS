const authService = require('./servico-autenticacao');

function showRegister(req, res) {
  res.render('auth/cadastro', { pageTitle: 'Criar conta', errors: [], formData: {} });
}

function showLogin(req, res) {
  res.render('auth/entrar', { pageTitle: 'Entrar', errors: [], formData: {} });
}

async function register(req, res, next) {
  try {
    const user = await authService.register(req.body);
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => error ? reject(error) : resolve());
    });
    req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.session.flash = { type: 'success', message: 'Conta criada. Bem-vindo ao K-SENSE LOGISTICS.' };
    res.redirect('/dashboard');
  } catch (error) {
    if (error.status) {
      return res.status(error.status).render('auth/cadastro', {
        pageTitle: 'Criar conta', errors: [error.message], formData: req.body
      });
    }
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const user = await authService.authenticate(req.body);
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => error ? reject(error) : resolve());
    });
    req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.session.flash = { type: 'success', message: 'Acesso autorizado.' };
    res.redirect('/dashboard');
  } catch (error) {
    if (error.status === 401) {
      return res.status(401).render('auth/entrar', {
        pageTitle: 'Entrar', errors: [error.message], formData: { email: req.body.email }
      });
    }
    next(error);
  }
}

function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('ksense.sid');
    res.redirect('/login');
  });
}

module.exports = { showRegister, showLogin, register, login, logout };
