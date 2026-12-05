/* Exercise the carousel through image events and real-style focus loss on detach. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/product-media.js'), 'utf8');

async function fixture(lang, {frameLabel, photoAlt} = {}) {
  let focused = null;
  const images = [];
  class Element {
    constructor() {
      this.children = [];
      this.dataset = {};
      this.attrs = {};
      this.events = {};
      this.classList = {toggle() {}};
    }
    get firstElementChild() { return this.children[0]; }
    remove() {
      if (!this.parentNode) return;
      if (focused === this || this.children.includes(focused)) focused = null;
      const siblings = this.parentNode.children;
      siblings.splice(siblings.indexOf(this), 1);
      this.parentNode = null;
    }
    append(...nodes) {
      for (const node of nodes) if (node instanceof Element) this.insertBefore(node, null);
    }
    insertBefore(node, anchor) {
      node.remove();
      node.parentNode = this;
      this.children.splice(anchor === null ? this.children.length : this.children.indexOf(anchor), 0, node);
    }
    replaceChildren(...nodes) {
      for (const child of [...this.children]) child.remove();
      this.append(...nodes);
    }
    querySelectorAll() { return this.children.filter(node => node.dataset.photoIndex !== undefined); }
    setAttribute(key, value) { this.attrs[key] = value; }
    addEventListener(key, fn) { this.events[key] = fn; }
  }

  const figure = new Element();
  figure.dataset.photo = 'frame';
  if (frameLabel) figure.dataset.photoSubject = frameLabel;
  const fallback = new Element();
  fallback.textContent = 'Illustration';
  figure.append(fallback);
  const loaded = () => ({naturalWidth: 1080, naturalHeight: 720});
  const context = vm.createContext({
    document: {
      documentElement: {lang}, body: {dataset: {}}, baseURI: 'https://example.test/',
      createElement: () => new Element(), querySelectorAll: () => [figure],
    },
    fetch: async () => ({
      ok: true,
      json: async () => ({frame: [1, 2].map(n => ({source: 'Maker', ...photoAlt, image_url: 'https://example.test/'+n+'.webp'}))}),
    }),
    Image: class extends Element { constructor() { super(); images.push(this); } },
    MutationObserver: class { observe() {} }, URL, Element,
  });
  vm.runInContext(source, context);
  await new Promise(resolve => setImmediate(resolve));
  const [image] = images;
  function load() { Object.assign(image, loaded()); image.events.load(); }
  load();
  const controls = figure.children.at(-1);
  const next = controls.children.at(-1);
  return {figure, fallback, image, controls, next, load, error: image.events.error,
    focused: () => focused, advance: () => { focused = next; next.events.click(); }};
}

test('photo navigation has matching locale labels in both catalogues', async () => {
  const ru = await fixture('ru');
  const en = await fixture('en');
  assert.deepEqual(ru.controls.children.map(b => b.attrs['aria-label']),
    ['Предыдущее фото', 'Фото 1', 'Фото 2', 'Следующее фото']);
  assert.deepEqual(en.controls.children.map(b => b.attrs['aria-label']),
    ['Previous photo', 'Photo 1', 'Photo 2', 'Next photo']);
});

test('photo controls retain keyboard focus after success and after fallback', async () => {
  const f = await fixture('en');
  f.advance();
  f.load();
  assert.equal(f.focused(), f.next);
  assert.equal(f.controls.children[2].attrs['aria-current'], 'true');
  f.advance();
  f.error();
  assert.deepEqual(f.figure.children, [f.fallback, f.controls]);
  assert.equal(f.focused(), f.next);
  f.advance();
  f.load();
  assert.equal(f.figure.children.length, 3);
  assert.equal(f.focused(), f.next);
});

test('a real frame photo has a localized model description when its own alt is missing', async () => {
  const frameLabel = 'Fairlight Faran';
  const en = await fixture('en', {frameLabel, photoAlt: {alt: 'Рама Fairlight Faran'}});
  const ru = await fixture('ru', {frameLabel});
  const described = await fixture('en', {frameLabel, photoAlt: {alt_en: 'Faran rear dropout'}});
  assert.match(en.image.alt, /^Photo of Fairlight Faran/);
  assert.match(ru.image.alt, /^Фото Fairlight Faran/);
  assert.match(described.image.alt, /^Faran rear dropout/);
});
