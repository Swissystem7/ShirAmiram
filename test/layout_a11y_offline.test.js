const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const home = require('../src/home_screen.js');

const root = path.join(__dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const shellSrc = fs.readFileSync(path.join(root, 'src', 'ui_shell.js'), 'utf8');
const homeSrc = fs.readFileSync(path.join(root, 'src', 'home_screen.js'), 'utf8');

test('setHTML leaves identical markup alone and writes changed markup', () => {
  let writes = 0;
  let value = '<span>a</span>';
  const el = {
    get innerHTML() { return value; },
    set innerHTML(v) { writes++; value = v; },
  };
  home.setHTML(el, '<span>a</span>');
  assert.equal(writes, 0);
  home.setHTML(el, '<span>b</span>');
  assert.equal(writes, 1);
  assert.equal(value, '<span>b</span>');
  home.setHTML(null, 'x');
});

test('home and profile screens re-render only when they open, not on every class change', () => {
  assert.match(homeSrc, /if \(wasHidden && !hidden\) fn\(\);/);
  assert.doesNotMatch(homeSrc, /\.innerHTML = (week|songChips|top)\b/);
});

test('the mini player repaints the buttons and bars only when their state changes', () => {
  const paint = shellSrc.slice(shellSrc.indexOf('function initPlayer'), shellSrc.indexOf('function placeMini'));
  assert.match(paint, /if \(key !== last\.key\)/);
  assert.match(paint, /if \(pct !== last\.pct\)/);
});

test('theme toggle names its action without a contradictory aria-pressed', () => {
  const apply = shellSrc.slice(shellSrc.indexOf('function applyTheme'), shellSrc.indexOf('function initTheme'));
  assert.match(apply, /removeAttribute\('aria-pressed'\)/);
  assert.match(apply, /setAttribute\('aria-label', label\)/);
});

test('the offline badge is announced as a status', () => {
  assert.match(shellSrc, /getElementById\('offline-badge'\)[\s\S]*setAttribute\('role', 'status'\)/);
});

test('service worker precaches past the HTTP cache and serves the page offline for any query string', () => {
  assert.match(sw, /new Request\(url, \{ cache: 'reload' \}\)/);
  assert.match(sw, /caches\.match\(event\.request, \{ ignoreSearch: true \}\)/);
  assert.match(sw, /caches\.match\('\.\/index\.html'\)/);
});
