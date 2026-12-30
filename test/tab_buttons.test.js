'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The flashcard level filters and the active-recall toggle reuse the .tab-btn look but have no
// data-tab. Only real tab buttons may switch screens, or pressing them hides every screen.
test('only buttons with data-tab switch screens', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.doesNotMatch(html, /querySelectorAll\('\.tab-btn'\)/);
  assert.equal((html.match(/querySelectorAll\('\.tab-btn\[data-tab\]'\)/g) || []).length, 2);
  assert.match(html, /id="srs-recall-toggle" class="tab-btn/);
});

test('the timed exam moves keyboard focus to the next question', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'exam_ui.js'), 'utf8');
  const chapter = ui.slice(ui.indexOf('function nextChapter('), ui.indexOf('function examEnd('));
  assert.match(chapter, /focusCard\(body\)/);
  assert.match(ui.slice(ui.indexOf('function focusCard(')), /focus\(\{ preventScroll: true \}\)/);
});

test('opening a screen from a button inside the old screen moves focus to the new screen', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const show = html.slice(html.indexOf('function showTab'), html.indexOf("document.querySelectorAll('.tab-btn[data-tab]').forEach((btn)"));
  assert.match(show, /const from = document\.activeElement/);
  assert.match(show, /from\.closest\('\.tab-content\.hidden'\)/);
  assert.match(show, /target\.focus\(\{ preventScroll: true \}\)/);
});
