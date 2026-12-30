// A learner reads the explanation at their own pace, and never sees a score nobody earned.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../app.js');
const AN = require('../src/analytics.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const between = (from, to) => {
  const start = HTML.indexOf(from);
  assert.ok(start >= 0, from);
  return HTML.slice(start, HTML.indexOf(to, start));
};
const view = (state) => {
  const res = AN.calculateAmiramScore(state, []);
  return A.amiramScoreView(res, AN.estimateCefr(res.score), Object.keys(state.cards).length);
};

test('no answers: no score, level or accuracy', () => {
  const v = view({ cards: {}, attempts: [] });
  assert.equal(v.score, '–');
  assert.equal(v.cefr, '–');
  assert.equal(v.cloze, '–');
  assert.equal(v.retention, '–');
  assert.equal(v.badge, 'עוד אין ציון');
  assert.equal(v.reportScore, 'עוד אין ציון');
});

test('flashcards only: retention is real, but there is still no score', () => {
  const v = view({ cards: { 1: { box: 5 } }, attempts: [] });
  assert.equal(v.score, '–');
  assert.equal(v.retention, '100%');
});

test('one answer is enough for an estimate, shown exactly as the estimator gives it', () => {
  const state = AN.recordAttempt({}, '1', 'cloze', true, new Date('2026-12-30T10:00:00Z'));
  const v = view(state);
  assert.equal(v.score, String(AN.calculateAmiramScore(state, []).score));
  assert.equal(v.cloze, '100%');
  assert.match(v.confidence, /1 דגימות/);
});

test('practice moves on only from the "next question" button', () => {
  assert.match(HTML, /<button id="quiz-next"[^>]*class="hidden /);
  const answered = between("$('quiz-explanation').textContent = explanation;", 'optsBox.appendChild(btn);');
  assert.match(answered, /nextBtn\.onclick/);
  assert.doesNotMatch(answered, /setTimeout/);
});

test('the timed exam shows no running score, and ends with its real result', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'exam_ui.js'), 'utf8');
  assert.match(ui, /setScreen\(\{ score: false, reset: false \}\)/);
  assert.match(ui.slice(ui.indexOf('function examEnd(')), /g\.correct \+ ' מתוך ' \+ g\.total/);
});
