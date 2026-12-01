const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class MockElement {
  constructor() {
    this.attributes = new Map([['aria-pressed', 'false']]);
    this.listeners = new Map();
  }

  addEventListener(type, callback) {
    this.listeners.set(type, callback);
  }

  getAttribute(name) {
    return this.attributes.get(name) || null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  click() {
    this.listeners.get('click')?.();
  }
}

function runAccessibilityScript(storage = new Map()) {
  const textToggle = new MockElement();
  const contrastToggle = new MockElement();
  const rootAttributes = new Map();
  const elements = {
    '[data-accessibility-text]': textToggle,
    '[data-accessibility-contrast]': contrastToggle
  };
  const document = {
    documentElement: {
      setAttribute: (name, value) => rootAttributes.set(name, value),
      removeAttribute: (name) => rootAttributes.delete(name)
    },
    querySelector: (selector) => elements[selector] || null,
    querySelectorAll: () => []
  };
  const window = {
    localStorage: {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value)
    }
  };
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'app.js');
  const script = fs.readFileSync(scriptPath, 'utf8');

  vm.runInNewContext(script, { document, window, console });
  return { textToggle, contrastToggle, rootAttributes, storage };
}

test('accessibility preferences toggle, expose pressed state, and persist between pages', () => {
  const storage = new Map();
  const firstPage = runAccessibilityScript(storage);

  firstPage.textToggle.click();
  firstPage.contrastToggle.click();
  assert.equal(firstPage.rootAttributes.get('data-text-size'), 'true');
  assert.equal(firstPage.rootAttributes.get('data-contrast'), 'true');
  assert.equal(firstPage.textToggle.getAttribute('aria-pressed'), 'true');
  assert.equal(firstPage.contrastToggle.getAttribute('aria-pressed'), 'true');

  const nextPage = runAccessibilityScript(storage);
  assert.equal(nextPage.rootAttributes.get('data-text-size'), 'true');
  assert.equal(nextPage.rootAttributes.get('data-contrast'), 'true');

  nextPage.textToggle.click();
  nextPage.contrastToggle.click();
  assert.equal(nextPage.rootAttributes.has('data-text-size'), false);
  assert.equal(nextPage.rootAttributes.has('data-contrast'), false);
  assert.equal(nextPage.textToggle.getAttribute('aria-pressed'), 'false');
  assert.equal(nextPage.contrastToggle.getAttribute('aria-pressed'), 'false');
});
