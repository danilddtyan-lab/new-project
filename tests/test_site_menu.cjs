'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/js/site.js'), 'utf8');

function menuFixture(compact) {
  const listeners = new Map();
  const classes = new Set();
  const attributes = new Map([['aria-expanded', 'false']]);
  let focus = 'none';

  // Model the real shared header: one menu button and one native disclosure.
  const header = {
    classList: {
      add: value => classes.add(value),
      contains: value => classes.has(value),
      toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value),
    },
    addEventListener: (name, listener) => listeners.set(name, listener),
  };
  const toggle = {
    hidden: true,
    closest: () => header,
    setAttribute: (key, value) => attributes.set(key, value),
    getAttribute: key => attributes.get(key),
    addEventListener: (name, listener) => listeners.set(name, listener),
    focus: () => { focus = 'menu'; },
  };
  const link = {};
  const disclosure = {
    open: false,
    contains: node => node === link,
    querySelector: () => ({focus: () => { focus = 'summary'; }}),
  };
  const nav = {
    querySelectorAll: selector => selector === '.nav-more' || (selector === '.nav-more[open]' && disclosure.open)
      ? [disclosure] : [],
  };

  vm.runInNewContext(source, {
    document: {
      body: {dataset: {page: 'routes'}},
      querySelector: selector => selector === '.journal-toggle' ? toggle : null,
      getElementById: id => id === 'journal-nav' ? nav : null,
    },
    matchMedia: () => ({matches: compact, addEventListener() {}}),
  });

  return {
    toggle, disclosure, link,
    focus: () => focus,
    clickMenu: () => listeners.get('click')(),
    escape(target) {
      let prevented = false;
      listeners.get('keydown')({key: 'Escape', target, preventDefault() { prevented = true; }});
      return prevented;
    },
  };
}

test('desktop Escape closes More and restores focus from its link', () => {
  const menu = menuFixture(false);
  menu.disclosure.open = true;
  assert.equal(menu.escape(menu.link), true);
  assert.equal(menu.disclosure.open, false);
  assert.equal(menu.focus(), 'summary');
});

test('Escape in a closed desktop menu does not take focus', () => {
  const menu = menuFixture(false);
  assert.equal(menu.escape(menu.toggle), false);
  assert.equal(menu.focus(), 'none');
});

test('compact Escape still closes the entire menu and focuses its button', () => {
  const menu = menuFixture(true);
  menu.clickMenu();
  assert.equal(menu.toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(menu.disclosure.open, true);
  menu.escape(menu.link);
  assert.equal(menu.toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(menu.disclosure.open, false);
  assert.equal(menu.focus(), 'menu');
});
