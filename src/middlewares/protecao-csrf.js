const crypto = require('node:crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function createToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function verifyToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const submitted = req.get('x-csrf-token') || req.body?._csrf || '';
  const stored = req.session.csrfToken || '';

  if (typeof submitted !== 'string' || submitted.length !== stored.length || !stored) {
    return res.status(403).render('errors/403', { pageTitle: 'Solicitação bloqueada' });
  }

  const valid = crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(stored));
  if (!valid) {
    return res.status(403).render('errors/403', { pageTitle: 'Solicitação bloqueada' });
  }
  return next();
}

module.exports = { createToken, verifyToken };
