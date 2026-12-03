'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'pwa.js'), 'utf8');

// Load the browser script in isolation and provide only the install-page controls.
function page(language, standalone = false) {
  const handlers = new Map();
  const buttonHandlers = new Map();
  const status = {textContent: 'Use the menu'};
  const button = {hidden: true, addEventListener: (key, fn) => buttonHandlers.set(key, fn)};
  vm.runInNewContext(source, {
    URL,
    document: {
      currentScript: {src: 'https://example.com/new-project/assets/js/pwa.js'},
      documentElement: {lang: language},
      querySelector: key => key === '[data-pwa-install]' ? button : status,
    },
    navigator: {},
    window: {isSecureContext: true},
    matchMedia: () => ({matches: standalone}),
    addEventListener: (key, fn) => handlers.set(key, fn),
  });
  return {button, status, click: () => buttonHandlers.get('click')(), fire: (key, ev) => handlers.get(key)(ev)};
}

function request(userChoice, prompt = async () => {}) {
  const calls = {prevented: false, prompted: 0};
  return {
    calls, userChoice,
    preventDefault: () => { calls.prevented = true; },
    prompt: async () => { calls.prompted++; return prompt(); },
  };
}

test('cancelled prompt is consumed and the install page still explains the Chrome menu', async () => {
  const p = page('ru');
  const ev = request(Promise.resolve({outcome: 'dismissed'}));
  p.fire('beforeinstallprompt', ev);
  assert.equal(p.button.hidden, false);
  assert.equal(ev.calls.prevented, true);
  await p.click();
  await p.click();
  assert.equal(ev.calls.prompted, 1);
  assert.equal(p.button.hidden, true);
  assert.match(p.status.textContent, /меню Chrome/);
});

test('a late rejection cannot replace the installed message or reopen the button', async () => {
  const p = page('en');
  let rejectOld;
  const ev = request(new Promise(() => {}), () => new Promise((_, reject) => { rejectOld = reject; }));
  p.fire('beforeinstallprompt', ev);
  const old = p.click();
  p.fire('appinstalled');
  rejectOld(new Error('old prompt closed'));
  await old;
  const stale = request(Promise.resolve({outcome: 'accepted'}));
  p.fire('beforeinstallprompt', stale);
  assert.equal(p.status.textContent, 'Veloburo is installed.');
  assert.equal(p.button.hidden, true);
});

test('standalone does not offer a fresh native prompt', () => {
  const p = page('ru', true);
  p.fire('beforeinstallprompt', request(Promise.resolve({outcome: 'accepted'})));
  assert.equal(p.button.hidden, true);
  assert.match(p.status.textContent, /установлено/);
});
