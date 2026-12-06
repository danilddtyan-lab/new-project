'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '../assets/js');
const source = ['gallery-posts.js', 'gallery-posts-ui.js']
  .map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');

test('gallery renders ready images without waiting and keeps editorial order', async () => {
  const images = [];
  class TestImage {
    constructor() { this.events = {}; images.push(this); }
    addEventListener(name, fn) { this.events[name] = fn; }
    load() {
      this.naturalWidth = 1920;
      this.naturalHeight = 1440;
      this.events.load();
    }
  }
  function element() {
    return {
      children: [], hidden: true,
      append(...children) { this.children.push(...children); },
      setAttribute() {},
      closest() { return this; },
      insertBefore(card, next) {
        if (next === null) this.children.push(card);
        else {
          const index = this.children.indexOf(next);
          assert.ok(index >= 0);
          this.children.splice(index, 0, card);
        }
      }
    };
  }
  const local = element();
  const remote = element();
  const document = {
    baseURI: 'https://test.example/new-project/en/gallery.html',
    documentElement: { lang: 'en' },
    body: { dataset: { root: '../' } },
    createElement: element,
    getElementById: id => id === 'route-photos' ? remote : local
  };
  vm.runInNewContext(source, { document, URL, Image: TestImage });
  const [firstLocal, secondLocal, first, broken, last] = images;
  assert.ok(firstLocal.src.startsWith('../gallery/'));
  firstLocal.events.error();
  secondLocal.load();
  last.load();
  await Promise.resolve();
  assert.equal(remote.hidden, false);
  assert.equal(remote.children.length, 1, 'first and middle requests are still pending');
  assert.equal(local.children.length, 1);
  const lastCard = remote.children[0];

  const initialUrl = broken.src;
  broken.events.error();
  assert.notEqual(broken.src, initialUrl, 'retry uses the original image');
  broken.events.error();
  first.load();
  await Promise.resolve();
  assert.equal(remote.children.length, 2);
  assert.equal(remote.children[1], lastCard, 'already-rendered card stays in place');
  assert.equal(remote.children[0].children[0].children[0], first);
  assert.match(first.alt, /^Rental tandem bikes/);
});
