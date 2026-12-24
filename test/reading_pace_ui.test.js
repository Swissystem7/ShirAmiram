'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const RP = require('../src/reading_pace_ui.js');

test('wordsIn counts words and handles empty input', () => {
  assert.equal(RP.wordsIn(' The quick  brown fox '), 4);
  assert.equal(RP.wordsIn('5 The fox 10 ran'), 3);
  assert.equal(RP.wordsIn(''), 0);
  assert.equal(RP.wordsIn(undefined), 0);
});

test('paceLineHe gives words per minute with a Hebrew tip per tier', () => {
  assert.equal(RP.paceLineHe(140, 60), '140 מילים לדקה. ' + RP.TIP_HE.OPTIMAL_PACING);
  assert.match(RP.paceLineHe(50, 60), /^50 מילים לדקה\. קצב איטי/);
  assert.match(RP.paceLineHe(200, 60), /קצב מהיר/);
  assert.match(RP.paceLineHe(400, 60), /מהר מדי/);
  assert.equal(RP.paceLineHe(100, 0), '');
});

test('estimateLineHe gives at least one minute', () => {
  assert.equal(RP.estimateLineHe('word '.repeat(280)), 'זמן קריאה משוער: כ-2 דק׳');
  assert.equal(RP.estimateLineHe('short text'), 'זמן קריאה משוער: כ-1 דק׳');
  assert.equal(RP.estimateLineHe(''), '');
});

test('the page and the offline cache load the reading pace modules', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const f of ['src/reading_speed_calculator.js', 'src/reading_pace_ui.js']) {
    assert.ok(html.includes('src="' + f + '"'), f + ' in index.html');
    assert.ok(sw.includes("'./" + f + "'"), f + ' in sw.js');
  }
});
