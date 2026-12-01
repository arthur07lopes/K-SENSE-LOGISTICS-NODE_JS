const { validationResult } = require('express-validator');

function validate(redirectTo) {
  return (req, res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    const messages = result.array().map((item) => item.msg);
    req.session.flash = { type: 'error', message: messages.join(' ') };
    const destination = typeof redirectTo === 'function' ? redirectTo(req) : redirectTo;
    return res.redirect(destination);
  };
}

module.exports = validate;
