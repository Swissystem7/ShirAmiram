'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WI = require('../src/word_insights_ui.js');

test('familyLine lists the other forms of a known family', () => {
  const line = WI.familyLine('create');
  assert.match(line, /creation \(שם עצם\)/);
  assert.match(line, /creative \(שם תואר\)/);
  assert.match(line, /creatively \(תואר הפועל\)/);
  assert.doesNotMatch(line, /create \(פועל\)/);
});

test('familyLine is empty for a word outside the families', () => {
  assert.equal(WI.familyLine('albeit'), '');
  assert.match(WI.familyLine('mutual'), /^$|mutually/);
  assert.equal(WI.familyLine(''), '');
});

test('affixLine shows a suffix only when it fits the part of speech', () => {
  assert.match(WI.affixLine('careful', 'adjective', new Set()), /-ful = מלא ב…/);
  assert.equal(WI.affixLine('never', 'adverb', new Set()), '');
  assert.equal(WI.affixLine('careful', 'noun', new Set()), '');
  assert.equal(WI.affixLine('element', 'noun', new Set()), '');
  assert.equal(WI.affixLine('legal', 'adjective', new Set()), '');
  assert.equal(WI.affixLine('factor', 'noun', new Set()), '');
  assert.match(WI.affixLine('environment', 'noun', new Set()), /-ment/);
});

test('affixLine shows a prefix only when the rest is a known word', () => {
  const known = new Set(['happy', 'build']);
  assert.match(WI.affixLine('unhappy', 'adjective', known), /un- = לא \/ שלילה/);
  assert.match(WI.affixLine('rebuild', 'verb', known), /re- = שוב \/ מחדש/);
  assert.equal(WI.affixLine('reason', 'noun', known), '');
});

test('word insight lines are marked right-to-left inside the English word cell', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'word_insights_ui.js'), 'utf8');
  assert.match(src, /div\.dir = "rtl";/);
});
