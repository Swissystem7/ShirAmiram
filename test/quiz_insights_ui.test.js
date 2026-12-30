'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const QI = require('../src/quiz_insights_ui.js');
const clues = require('../src/contextual_clue_analyzer.js');
const EA = require('../src/error_analytics.js');

test('clueLine names contrast signals and the opposite direction', () => {
  const line = QI.clueLine('Although the plan was ___, it failed.', clues);
  assert.match(line, /although \(ניגוד\)/);
  assert.match(line, /מתהפך/);
});

test('clueLine names cause signals as reinforcing', () => {
  const line = QI.clueLine('It rained, therefore the game was ___.', clues);
  assert.match(line, /therefore \(סיבה ותוצאה\)/);
  assert.match(line, /אותו כיוון/);
});

test('clueLine is empty with no signal words or no analyzer', () => {
  assert.equal(QI.clueLine('The cat sat on the ___.', clues), '');
  assert.equal(QI.clueLine(undefined, clues), '');
});

test('isWordMistake keeps only wrong single-word choices', () => {
  assert.equal(QI.isWordMistake('adapt', 'adopt', false), true);
  assert.equal(QI.isWordMistake('adapt', 'adopt', true), false);
  assert.equal(QI.isWordMistake('adapt', 'Adapt', false), false);
  assert.equal(QI.isWordMistake('The plan worked.', 'It failed.', false), false);
  assert.equal(QI.isWordMistake(3, 'x', false), false);
});

test('addMistake caps the stored list at MAX, keeping the newest', () => {
  let list = [];
  for (let i = 0; i < QI.MAX + 5; i++) list = QI.addMistake(list, 'word' + 'a'.repeat(i % 3), 'other');
  assert.equal(list.length, QI.MAX);
  assert.deepEqual(QI.addMistake(null, ' adapt ', 'adopt'), [{ targetWord: 'adapt', chosenDistractor: 'adopt' }]);
});

test('stored mistakes feed the error analytics summary', () => {
  const list = QI.addMistake(QI.addMistake([], 'adapt', 'adopt'), 'happy', 'happily');
  const sum = EA.generateDiagnosticSummary(list);
  assert.equal(sum.total, 2);
  assert.equal(typeof sum.tipHe, 'string');
});

test('mistake card shows the tip only when there are enough mistakes to call it a pattern', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/quiz_insights_ui.js'), 'utf8');
  assert.match(src, /if \(sum\.total >= 5\) card\.append\(h, p, tip\);/);
});
