const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class MockClassList {
  constructor() {
    this.values = new Set();
  }

  toggle(value, force) {
    if (force) this.values.add(value);
    else this.values.delete(value);
  }

  contains(value) {
    return this.values.has(value);
  }
}

class MockElement {
  constructor(value = '') {
    this.value = value;
    this.textContent = '';
    this.dataset = {};
    this.classList = new MockClassList();
    this.listeners = new Map();
  }

  addEventListener(type, callback) {
    this.listeners.set(type, callback);
  }

  removeAttribute(name) {
    if (name === 'src') this.src = '';
  }

  dispatch(type) {
    this.listeners.get(type)?.();
  }
}

test('manufacturer selection loads its logo and preserves custom names when no logo profile matches', () => {
  const manufacturer = new MockElement('Dell');
  const preview = new MockElement();
  const mark = new MockElement();
  const logo = new MockElement();
  logo.hidden = true;
  const name = new MockElement();
  const description = new MockElement();
  const options = [
    { value: 'Dell', dataset: { brand: 'dell', mark: 'DELL', logoUrl: 'https://logos.example/dell.svg' } },
    { value: 'KaBuM!', dataset: { brand: 'kabum', mark: 'KA', logoUrl: 'https://logos.example/kabum.svg' } },
    { value: 'Lenovo', dataset: { brand: 'lenovo', mark: 'LEN', logoUrl: 'https://logos.example/lenovo.svg' } }
  ];
  const elements = {
    '#manufacturer': manufacturer,
    '#manufacturerPreview': preview,
    '#manufacturerMark': mark,
    '#manufacturerLogo': logo,
    '#manufacturerName': name,
    '#manufacturerDescription': description
  };
  const document = {
    querySelector: (selector) => elements[selector] || null,
    querySelectorAll: (selector) => selector === '#manufacturerOptions option' ? options : []
  };
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'app.js');
  const script = fs.readFileSync(scriptPath, 'utf8');

  vm.runInNewContext(script, { document });
  assert.equal(preview.dataset.brand, 'dell');
  assert.equal(name.textContent, 'Dell');
  assert.equal(mark.textContent, 'DELL');
  assert.equal(logo.src, 'https://logos.example/dell.svg');
  assert.equal(logo.hidden, true);
  logo.onload();
  assert.equal(logo.hidden, false);
  assert.equal(mark.hidden, true);

  manufacturer.value = 'Lenovo';
  manufacturer.dispatch('input');
  assert.equal(preview.dataset.brand, 'lenovo');
  assert.equal(name.textContent, 'Lenovo');
  assert.equal(mark.textContent, 'LEN');
  assert.equal(logo.src, 'https://logos.example/lenovo.svg');
  assert.equal(logo.hidden, true);
  logo.onerror();
  assert.equal(logo.hidden, true);
  assert.equal(mark.hidden, false);

  manufacturer.value = 'Kabum';
  manufacturer.dispatch('input');
  assert.equal(preview.dataset.brand, 'kabum');
  assert.equal(name.textContent, 'KaBuM!');
  assert.equal(mark.textContent, 'KA');
  assert.equal(logo.src, 'https://logos.example/kabum.svg');
  logo.onload();
  assert.equal(logo.hidden, false);

  manufacturer.value = 'Marca Personalizada';
  manufacturer.dispatch('input');
  assert.equal(preview.dataset.brand, 'generic');
  assert.equal(name.textContent, 'Marca Personalizada');
  assert.equal(manufacturer.value, 'Marca Personalizada');
  assert.equal(preview.classList.contains('has-brand'), false);
  assert.equal(logo.src, '');
});
