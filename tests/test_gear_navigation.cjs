'use strict';

const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../assets/js/gear.js'), 'utf8');

function mount(language, initialHash) {
  const handlers = {};
  const location = { hash: initialHash };
  const sibling = 'https://example.test/new-project/' + (language === 'ru' ? 'en/' : '') + 'gear.html';
  const link = { href: sibling };
  const gearRoot = { dataset: { section: 'bags tires' } };
  const section = {
    querySelector: name => name === 'input[type=search]' ? null : { value: '', addEventListener() {} },
    querySelectorAll: () => []
  };
  runInNewContext(source, {
    document: {
      documentElement: { lang: language },
      getElementById: name => name === 'gear-sections' ? gearRoot : section,
      querySelector: () => link
    },
    window: { addEventListener: (type, callback) => { handlers[type] = callback; } },
    URL,
    location,
    gearSections: ['bags','tires'].map(id => ({ id, title: id, caption: id, items: [] })),
    englishGearSections: { bags: ['Bags','Bags'], tires: ['Tyres','Tyres'] },
    freeTourBags: []
  });
  return { link, sibling, changeHash: hash => { location.hash = hash; handlers.hashchange(); } };
}

for (const language of ['ru','en']) {
  test('the language switch keeps the selected equipment section (' + language + ')', () => {
    const { link, sibling, changeHash } = mount(language, '#tires');
    assert.equal(link.href, sibling + '#tires');
    changeHash('#bags');
    assert.equal(link.href, sibling + '#bags');
    changeHash('#freetour-bags');
    assert.equal(link.href, sibling + '#freetour-bags');
    changeHash('#main-content'); // The skip link is not a catalogue selection.
    assert.equal(link.href, sibling);
    changeHash(''); // Back to the unanchored page.
    assert.equal(link.href, sibling);
  });
}
