// index.html loads its scripts with defer so the first paint does not wait for them. The start-up
// order must stay what it was with plain <script> tags: every file, then the page script, then the
// DOMContentLoaded init of progress_ui.js and ui_shell.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
// LF form, so the multi-line checks below pass on a Windows checkout (CRLF) as on CI.
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

test('every local script in index.html is deferred, except the inline theme and page scripts', () => {
  const external = [...HTML.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map((m) => m[0]);
  assert.ok(external.length > 20);
  for (const tag of external) assert.match(tag, /^<script defer src="/, tag);
});

test('the page script starts on DOMContentLoaded, and opens on the home screen that ui_shell.js shows', () => {
  const start = HTML.indexOf("document.addEventListener('DOMContentLoaded', () => {\n    const A = window.ShirAmiram;");
  assert.ok(start > 0, 'page script waits for DOMContentLoaded');
  const tail = HTML.slice(HTML.lastIndexOf('</script>\n</body>') - 80);
  assert.match(tail, /showTab\('home'\);\n {4}paint\(\);\n {2}\}\);\n<\/script>/);
  // The HTML itself already shows that screen, so the first paint is the home screen and nothing is
  // swapped when the scripts start: home visible and pressed, every other screen hidden.
  const shown = [...HTML.matchAll(/<section id="([\w-]+)" class="tab-content(?! hidden)[^"]*"/g)].map((m) => m[1]);
  assert.deepEqual(shown, ['home']);
  assert.match(HTML, /<nav [^>]*aria-label="מסכים" data-single="true">/);
  const tabs = [...HTML.matchAll(/<button type="button" class="tab-btn [^"]*" data-tab="([\w-]+)" aria-pressed="(true|false)"( hidden)?/g)];
  assert.equal(tabs.length, 11);
  for (const [, id, pressed, hidden] of tabs) {
    assert.equal(pressed, String(id === 'home'), `${id} pressed`);
    assert.equal(Boolean(hidden), id !== 'home', `${id} hidden`);
  }
});

function runDeferred(file, readyState, deferred) {
  const listeners = [];
  const doc = {
    readyState,
    currentScript: deferred ? { defer: true } : null,
    addEventListener: (type, fn) => listeners.push([type, fn]),
    querySelector: () => null,
    getElementById: () => null,
    documentElement: { getAttribute: () => null, setAttribute() {} },
  };
  // progress_ui.js needs its tracker to be present; init only runs later, so the stub is never called
  const sandbox = { console, document: doc, setTimeout: () => 0, ShirAmiramProgress: { load: () => ({}) }, ShirAmiramAlias: { load: () => ({}) } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
  return listeners.filter(([type]) => type === 'DOMContentLoaded').length;
}

test('progress_ui.js, alias_ui.js and ui_shell.js wait for DOMContentLoaded when deferred, as they did while loading', () => {
  for (const file of ['src/progress_ui.js', 'src/alias_ui.js', 'src/ui_shell.js']) {
    assert.equal(runDeferred(file, 'loading', false), 1, file + ' while loading');
    assert.equal(runDeferred(file, 'interactive', true), 1, file + ' when deferred');
  }
});
