const bcrypt = require('bcryptjs');
const { User } = require('../../models/modelos');
const AppError = require('../../utils/erro-assincrono');

async function register({ name, email, password }) {
  const existing = await User.findOne({ where: { email } });
  if (existing) throw new AppError('Já existe uma conta com este e-mail.', 409);

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  return user;
}

async function authenticate({ email, password }) {
  const user = await User.findOne({ where: { email, isActive: true } });
  if (!user) throw new AppError('E-mail ou senha não conferem.', 401);

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw new AppError('E-mail ou senha não conferem.', 401);
  return user;
}

module.exports = { register, authenticate };
