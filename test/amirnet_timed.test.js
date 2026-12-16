'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const AM = require('../src/amirnet_timed.js');
const EXAM = require('../src/exam_simulator.js');
const VOCAB = require('../data/imports/amiram_vocab_full.json');
const RESTATEMENTS = require('../data/imports/amiram_restatements.json');
const READING = require('../data/imports/amiram_reading_passages.json');

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const pools = {
  cloze: VOCAB.filter((w) => w && w.word && w.sample_sentence),
  restatement: RESTATEMENTS,
  reading: READING
};

test('chapter layout matches NITE: 4/4, 5/15, 3/6 and 39 minutes in all', () => {
  assert.deepEqual(AM.SECTIONS.map((s) => [s.type, s.count, s.minutes]), [
    ['cloze', 4, 4], ['cloze', 4, 4], ['reading', 5, 15],
    ['restatement', 3, 6], ['restatement', 3, 6], ['cloze', 4, 4]
  ]);
  assert.equal(AM.SECTIONS.reduce((n, s) => n + s.minutes, 0), 39);
});

test('buildExam on the real data gives 23 unique questions in 6 chapters', () => {
  const exam = AM.buildExam(pools, { random: seeded(7), mapCloze: (w) => EXAM.buildQuestion(w, VOCAB) });
  assert.equal(exam.sections.length, 6);
  assert.equal(exam.questions.length, 23);
  assert.equal(exam.totalMinutes, 39);
  const keys = exam.questions.map((q) => (q.source_sentence ? 'r' : q.correct_index !== undefined ? 'p' : 'c') + ':' + q.id);
  assert.equal(new Set(keys).size, keys.length);
  const reading = exam.sections[2];
  assert.ok(reading.passage);
  assert.deepEqual(reading.questions, reading.passage.questions.slice(0, 5));
  exam.sections.forEach((s, k) => {
    assert.equal(s.index, k);
    assert.equal(exam.questions[s.start], s.questions[0]);
    assert.equal(s.durationSec, s.minutes * 60);
  });
  exam.sections.filter((s) => s.type === 'cloze').forEach((s) => s.questions.forEach((q) => {
    assert.ok(q.question.includes('______'));
    assert.ok(q.options.includes(q.answer));
  }));
});

test('buildExam does not change the input pools', () => {
  const before = JSON.stringify(RESTATEMENTS);
  AM.buildExam(pools, { random: seeded(3) });
  assert.equal(JSON.stringify(RESTATEMENTS), before);
});

test('buildExam refuses pools that are too small', () => {
  assert.throws(() => AM.buildExam({ cloze: pools.cloze.slice(0, 11), restatement: RESTATEMENTS, reading: READING }), RangeError);
  assert.throws(() => AM.buildExam({ cloze: pools.cloze, restatement: RESTATEMENTS.slice(0, 5), reading: READING }), RangeError);
  assert.throws(() => AM.buildExam({ cloze: pools.cloze, restatement: RESTATEMENTS, reading: [] }), RangeError);
  assert.throws(() => AM.buildExam(pools, { random: () => 1 }), RangeError);
});

test('each chapter has its own clock: no time carries over', () => {
  const sec = { durationSec: 240 };
  assert.equal(AM.remainingSec(sec, 1000, 1000), 240);
  assert.equal(AM.remainingSec(sec, 1000, 61000), 180);
  assert.equal(AM.remainingSec(sec, 1000, 999999), 0);
  assert.equal(AM.remainingSec(sec, 5000, 1000), 240);
  assert.equal(AM.formatClock(900), '15:00');
  assert.equal(AM.formatClock(65), '1:05');
  assert.equal(AM.formatClock(-3), '0:00');
});

test('sectionIndexOf and grade count per chapter; unanswered is wrong', () => {
  const exam = AM.buildExam(pools, { random: seeded(11) });
  assert.equal(AM.sectionIndexOf(exam, 0), 0);
  assert.equal(AM.sectionIndexOf(exam, 8), 2);
  assert.equal(AM.sectionIndexOf(exam, 22), 5);
  assert.equal(AM.sectionIndexOf(exam, 23), -1);
  const results = [];
  results[0] = true; results[1] = false; results[8] = true; results[22] = true;
  const g = AM.grade(exam, results);
  assert.equal(g.correct, 3);
  assert.equal(g.total, 23);
  assert.deepEqual(g.perSection.map((p) => p.correct), [1, 0, 1, 0, 0, 1]);
  assert.equal(g.practiceScore, Math.round(50 + 3 / 23 * 100));
  assert.equal(AM.grade(exam, []).practiceScore, 50);
});

test('restatement options are shuffled, so the right answer is not always first', () => {
  const firsts = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const exam = AM.buildExam(pools, { random: seeded(seed) });
    exam.sections.filter((s) => s.type === 'restatement').forEach((s) => s.questions.forEach((q) => {
      assert.equal(q.options.filter((o) => o.is_correct).length, 1);
      firsts.add(q.options.findIndex((o) => o.is_correct));
    }));
  }
  assert.ok(firsts.size >= 3);
  assert.ok(RESTATEMENTS.every((q) => q.options[0].is_correct));
});
