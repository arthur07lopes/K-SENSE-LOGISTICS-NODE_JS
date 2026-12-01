const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');

test('login and registration render a toggle for each password field', async () => {
  const views = [
    ['entrar.ejs', 'login', 1],
    ['cadastro.ejs', 'register', 2]
  ];

  for (const [file, theme, expectedToggles] of views) {
    const html = await ejs.renderFile(path.join(__dirname, '..', 'views', 'auth', file), {
      pageTitle: 'Teste',
      pageTheme: theme,
      csrfToken: 'test-token',
      flash: null,
      errors: [],
      currentUser: null,
      formData: {}
    });

    assert.equal((html.match(/data-password-toggle/g) || []).length, expectedToggles);
  }
});

test('password visibility toggle updates input type and accessible label', () => {
  const input = { type: 'password' };
  const attributes = new Map([['aria-controls', 'password']]);
  const listeners = {};
  const classes = new Set();
  const toggle = {
    getAttribute: (name) => attributes.get(name),
    setAttribute: (name, value) => attributes.set(name, value),
    addEventListener: (name, listener) => { listeners[name] = listener; },
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      }
    }
  };
  const document = {
    querySelectorAll(selector) {
      if (selector === '[data-password-toggle]') return [toggle];
      return [];
    },
    getElementById(id) {
      return id === 'password' ? input : null;
    },
    querySelector() {
      return null;
    }
  };
  const appScript = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');

  vm.runInNewContext(appScript, { document });
  listeners.click();
  assert.equal(input.type, 'text');
  assert.equal(attributes.get('aria-label'), 'Ocultar senha');
  assert.equal(classes.has('is-visible'), true);

  listeners.click();
  assert.equal(input.type, 'password');
  assert.equal(attributes.get('aria-label'), 'Mostrar senha');
  assert.equal(classes.has('is-visible'), false);
});
