'use strict';

// Exercise the actual worker with controlled network and cache responses.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const origin = 'https://example.com';
const prefix = '/new-project/';

function createWorker(network) {
  const handlers = new Map();
  const cached = new Map();
  const cache = {
    async addAll(urls) {
      for (const url of urls) cached.set(url, {url});
    },
    async match(url) { return cached.get(url); },
  };
  vm.runInNewContext(source, {
    URL,
    self: {
      registration: {scope: origin + prefix},
      addEventListener: (name, handler) => handlers.set(name, handler),
    },
    caches: {open: async () => cache},
    fetch: network,
  });

  return {
    install() {
      let pending;
      handlers.get('install')({waitUntil: promise => { pending = promise; }});
      return pending;
    },
    navigate(url, overrides = {}) {
      let response;
      const request = {url: new URL(url, origin).href, method: 'GET', mode: 'navigate', ...overrides};
      handlers.get('fetch')({request, respondWith: promise => { response = promise; }});
      return response;
    },
    cached,
  };
}

test('offline page navigations use the matching fallback, not copies of site pages', async () => {
  const worker = createWorker(async () => { throw new Error('offline'); });
  await worker.install();
  assert.deepEqual([...worker.cached.keys()], ['ru', 'en'].map(lang =>
    origin + prefix + 'assets/pwa/offline-' + lang + '.html'));
  for (const [file, lang] of [['', 'ru'], ['routes.html?offline=1', 'ru'], ['en', 'en'], ['en/route-guides/ortosai-hills.html', 'en']]) {
    const result = await worker.navigate(prefix + file);
    assert.ok(result.url.endsWith('offline-' + lang + '.html'), file);
  }
});

test('direct asset and API navigation is not replaced with offline HTML', async () => {
  const worker = createWorker(async () => ({status: 200}));
  for (const url of ['data/sample.gpx', 'assets/pwa/icon-192.png', 'manifest.webmanifest', 'api/health']) {
    assert.equal(worker.navigate(prefix + url), undefined, url);
  }
  assert.equal(worker.navigate('/other/routes.html'), undefined);
  assert.equal(worker.navigate('https://other.example/routes.html'), undefined);
  assert.equal(worker.navigate(prefix + 'routes.html', {method: 'POST'}), undefined);
  assert.equal(worker.navigate(prefix + 'routes.html', {mode: 'cors'}), undefined);
});

test('online HTTP responses pass through, including a genuine missing page', async () => {
  const http404 = {status: 404};
  const worker = createWorker(async () => http404);
  assert.equal(await worker.navigate(prefix + 'not-found.html'), http404);
});
