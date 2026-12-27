'use strict';
// A returning visitor must not get a new page with the last release's code: sw.js answers scripts and
// styles from the network first, and from the cache only when the network fails or the page itself was cached.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function worker() {
  const net = { up: true };
  const cached = new Map();
  const keyOf = (request) => (typeof request === 'string' ? request : request.url);
  const listeners = {};
  const cache = { put: async (request, response) => { cached.set(keyOf(request), response.body); }, addAll: async () => {} };
  const reply = (body) => ({ body, status: 200, type: 'basic', clone: () => reply(body) });
  const context = {
    URL, setTimeout, clearTimeout,
    Response: { error: () => ({ body: 'error' }) },
    caches: {
      open: async () => cache,
      keys: async () => [],
      match: async (request) => (cached.has(keyOf(request)) ? reply(cached.get(keyOf(request))) : undefined),
    },
    fetch: async (request) => {
      if (!net.up) throw new Error('offline');
      return reply(`new ${keyOf(request)}`);
    },
    self: { addEventListener: (type, fn) => { listeners[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), context);
  const get = async (url, extra) => {
    let answer;
    const { mode = 'no-cors', destination = '', ...ids } = extra;
    listeners.fetch({ request: { method: 'GET', url, mode, destination }, ...ids, respondWith: (p) => { answer = p; }, waitUntil() {} });
    return (await answer).body;
  };
  return { net, cached, get };
}

const SITE = 'https://app.test/';

test('scripts and styles come from the network even when an old copy is cached', async () => {
  const { cached, get } = worker();
  for (const [file, destination] of [['app.js', 'script'], ['css/style.css', 'style']]) {
    cached.set(SITE + file, 'old');
    assert.equal(await get(SITE + file, { destination, clientId: 'tab' }), `new ${SITE}${file}`);
  }
});

test('fonts still open from the cache at once', async () => {
  const { cached, get } = worker();
  cached.set(`${SITE}fonts/a.woff2`, 'cached');
  assert.equal(await get(`${SITE}fonts/a.woff2`, { destination: 'font', clientId: 'tab' }), 'cached');
});

test('offline, the cached page opens with its own cached scripts', async () => {
  const { net, cached, get } = worker();
  cached.set(SITE, 'cached page');
  cached.set(`${SITE}app.js`, 'cached code');
  net.up = false;
  assert.equal(await get(SITE, { mode: 'navigate', resultingClientId: 'tab' }), 'cached page');
  assert.equal(await get(`${SITE}app.js`, { destination: 'script', clientId: 'tab' }), 'cached code');
  net.up = true;
  assert.equal(await get(`${SITE}app.js`, { destination: 'script', clientId: 'tab' }), 'cached code', 'same tab, same release');
  assert.equal(await get(`${SITE}app.js`, { destination: 'script', clientId: 'other' }), `new ${SITE}app.js`);
});
