'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('assets/js/glossary-language.js');
const pages = ['glossary/index.html', 'en/glossary/index.html'].map(read);
const getTerms = page => Array.from(page.matchAll(/<div id="([^"]+)"><dt>/g), m => m[1]);

test('both glossary pages expose the same term IDs and load the language helper', () => {
  const [ru, en] = pages.map(getTerms);
  assert.ok(ru.length > 0);
  assert.equal(new Set(ru).size, ru.length);
  assert.deepEqual(ru, en);
  for (const page of pages) assert.match(page, /src="[^"]+\/glossary-language\.js\?v=\d+"/);
});

test('language switch carries terms, not the skip link or an unknown fragment', () => {
  for (const page of pages) {
    const base = page.match(/class="language-link" href="([^"]+)"/)[1];
    const link = {
      href: base,
      getAttribute: () => base,
      setAttribute(name, value) { assert.equal(name, 'href'); this.href = value; }
    };
    const location = { hash: '#micro-spline' };
    let onHashChange;
    const window = { addEventListener(name, fn) { assert.equal(name, 'hashchange'); onHashChange = fn; } };
    const document = {
      querySelector: () => link,
      querySelectorAll: () => getTerms(page).map(id => ({ id }))
    };
    vm.runInNewContext(source, { document, location, window });
    assert.equal(link.href, base + '#micro-spline');
    for (const [hash, suffix] of [['#boost', '#boost'], ['#main-content', ''], ['#missing', ''], ['', '']]) {
      location.hash = hash;
      onHashChange();
      assert.equal(link.href, base + suffix);
    }
  }
});
