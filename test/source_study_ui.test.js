'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SS = require('../src/source_study_ui.js');
const PASSAGES = require('../src/amiram_reading_data.js');
const VOCAB = require('../src/amiram_vocab_data.js');

const SAMPLE = {
  title: 'Test passage',
  hebrew_title: 'קטע בדיקה',
  target_vocab: ['adapt', 'benefit', 'challenge', 'achieve'],
  paragraphs: ['Students adapt quickly. The benefit is clear!', 'Every challenge helps. They achieved a lot?'],
};

test('buildQuiz blanks the target word in a passage sentence and keeps the answer among the options', () => {
  const quiz = SS.buildQuiz(SAMPLE);
  assert.equal(quiz.length, 4);
  assert.equal(quiz[0].prompt, 'Students ' + SS.BLANK + ' quickly.');
  assert.equal(quiz[3].prompt, 'They ' + SS.BLANK + ' a lot?', 'inflected forms are blanked too');
  for (const q of quiz) {
    assert.ok(q.options.includes(q.answer));
    assert.equal(new Set(q.options).size, q.options.length);
    assert.deepEqual([...q.options].sort(), q.options);
    assert.ok(!new RegExp(q.answer, 'i').test(q.prompt));
  }
  assert.equal(SS.buildQuiz(SAMPLE, 2).length, 2);
});

test('buildQuiz skips words missing from the text and handles empty input', () => {
  assert.deepEqual(SS.buildQuiz({ target_vocab: ['zebra'], paragraphs: ['No match here.'] }), []);
  assert.deepEqual(SS.buildQuiz(null), []);
  assert.deepEqual(SS.buildQuiz({ target_vocab: ['solo'], paragraphs: ['A solo run.'] })[0].options, ['solo']);
});

test('every real passage gives a quiz of at least 3 questions', () => {
  assert.ok(PASSAGES.length >= 7);
  for (const p of PASSAGES) assert.ok(SS.buildQuiz(p).length >= 3, p.id);
});

test('buildPodcast opens in Hebrew, reads the passage in English and ends with words and meanings', () => {
  const segs = SS.buildPodcast(SAMPLE, [{ word: 'adapt', hebrew_translation: 'להסתגל' }]);
  assert.deepEqual(segs[0], { lang: 'he-IL', text: 'פרק קצר: קטע בדיקה' });
  assert.deepEqual(segs[1], { lang: 'en-US', text: 'Test passage' });
  assert.equal(segs[2].text, SAMPLE.paragraphs[0]);
  const i = segs.findIndex((s) => s.text === 'adapt');
  assert.deepEqual(segs[i + 1], { lang: 'he-IL', text: 'להסתגל' });
  assert.deepEqual(SS.buildPodcast(null), []);
  const real = SS.buildPodcast(PASSAGES[0], VOCAB);
  assert.ok(real.some((s) => s.lang === 'he-IL' && s.text !== real[0].text && s.text !== 'מילים לזכור מהקטע:'));
});

test('playPodcast queues one utterance per segment with its language, or reports no support', () => {
  const spoken = [];
  let cancelled = 0;
  const synth = { cancel: () => { cancelled += 1; }, speak: (u) => spoken.push(u) };
  function Utter(text) { this.text = text; }
  assert.equal(SS.playPodcast([{ lang: 'he-IL', text: 'שלום' }, { lang: 'en-US', text: 'Hi' }], synth, Utter), true);
  assert.equal(cancelled, 1);
  assert.deepEqual(spoken.map((u) => [u.lang, u.text]), [['he-IL', 'שלום'], ['en-US', 'Hi']]);
  assert.equal(SS.playPodcast([{ lang: 'he-IL', text: 'x' }], null, Utter), false);
  assert.equal(SS.playPodcast([], synth, Utter), false);
});

test('scoreLineHe', () => {
  assert.equal(SS.scoreLineHe(3, 3), 'כל הכבוד! 3 מתוך 3 נכונות.');
  assert.match(SS.scoreLineHe(1, 3), /^1 מתוך 3 נכונות\. כדאי לקרוא שוב/);
  assert.equal(SS.scoreLineHe(0, 0), '');
});

test('the page and the offline cache load the source study module', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(html.includes('src="src/source_study_ui.js"'));
  assert.ok(sw.includes("'./src/source_study_ui.js'"));
});
