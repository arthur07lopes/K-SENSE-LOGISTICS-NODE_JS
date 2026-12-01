const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const navigationView = path.join(__dirname, '..', 'views', 'partials', 'navegacao.ejs');

async function renderNavigation(currentPath, currentUser) {
  return ejs.renderFile(navigationView, {
    currentPath,
    currentUser,
    csrfToken: 'test-token'
  });
}

test('highlights the current section, including nested pages', async () => {
  const cases = [
    ['/dashboard', '/dashboard'],
    ['/products/new', '/products'],
    ['/inventory', '/inventory'],
    ['/companies', '/companies'],
    ['/shipments/123', '/shipments/new']
  ];

  for (const [currentPath, expectedHref] of cases) {
    const html = await renderNavigation(currentPath, { name: 'Operador' });
    const activeLinks = [...html.matchAll(/<a href="([^"]+)" class="is-active" aria-current="page">/g)];
    assert.deepEqual(activeLinks.map((match) => match[1]), [expectedHref]);
  }
});

test('highlights the selected authentication tab when signed out', async () => {
  const html = await renderNavigation('/register', null);
  const activeLinks = [...html.matchAll(/<a href="([^"]+)" class="is-active" aria-current="page">/g)];
  assert.deepEqual(activeLinks.map((match) => match[1]), ['/register']);
});
