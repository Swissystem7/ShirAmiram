'use strict';
// The desktop layout makes #home a grid by id, which outweighs the .hidden class of the tabs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');

test('on a wide screen the home screen leaves when another tab opens', () => {
  const shir = read('css', 'shir.css');
  const all = shir + read('css', 'exam.css');
  const html = read('index.html');
  assert.ok(html.indexOf('css/shir.css') < html.indexOf('css/exam.css'));
  if (/#home \{[^}]*display: grid/.test(shir)) assert.match(all, /#home\.hidden \{\s*display: none/);
});

test('every rule in the hand-written styles is closed', () => {
  for (const name of ['shir.css', 'exam.css']) {
    let depth = 0;
    for (const c of read('css', name).replace(/\/\*[\s\S]*?\*\//g, '')) {
      if (c === '{') depth++;
      if (c === '}') depth--;
      assert.ok(depth >= 0 && depth <= 3, name);
    }
    assert.equal(depth, 0, name);
  }
});
