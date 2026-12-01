const fs = require('node:fs');
const path = require('node:path');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const env = require('./ambiente');

fs.mkdirSync(path.dirname(env.sessionDatabase), { recursive: true });

const store = new SQLiteStore({
  db: path.basename(env.sessionDatabase),
  dir: path.dirname(env.sessionDatabase),
  table: 'sessions'
});

module.exports = session({
  store,
  name: 'ksense.sid',
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    maxAge: 1000 * 60 * 60 * 8
  }
});
