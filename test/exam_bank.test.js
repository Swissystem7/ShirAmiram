'use strict';
// The exam-level practice bank, the placement test, item rotation and the practice estimate.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../src/exam_bank.js');
const AM = require('../src/amirnet_timed.js');
const EX = require('../src/exam_simulator.js');

const read = (...p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8'));
const K = read('data', 'exam', 'practice_bank.json');
const WP = require('../src/word_practice.js');
const LIST = WP.apply(read('data', 'imports', 'amiram_vocab_full.json'));
const VOCAB = WP.ready(LIST);
const REST = read('data', 'imports', 'amiram_restatements.json');
const PASSAGES = read('data', 'imports', 'amiram_reading_passages.json');
const fakeStore = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const seeded = (n) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };

test('bank: every question has four different options, one answer and an explanation', () => {
  const lectures = K.lectures.flatMap((l) => l.clips.flatMap((c) => c.questions));
  const all = [...K.cloze, ...K.grammar, ...K.continuations, ...lectures];
  assert.deepEqual([K.cloze.length, K.word_formation.length, K.grammar.length, lectures.length, K.continuations.length, K.writing.length], [72, 40, 40, 20, 16, 8]);
  for (const q of all) {
    assert.equal(new Set(q.options).size, 4, q.question);
    assert.equal(q.options.filter((o) => o === q.answer).length, 1, q.question);
    assert.ok(q.explanation, q.question);
  }
  for (const q of K.word_formation) {
    assert.ok(q.answers.length && q.answer_he && q.explanation, q.id);
    assert.ok(!q.answers.includes(q.base), q.id);
    assert.match(q.question, /_{2,}/);
  }
  for (const w of K.writing) {
    const n = B.wordCount(w.sample);
    assert.ok(n >= B.WRITING.min && n <= B.WRITING.max, w.id + ' ' + n);
  }
  const ids = [...K.cloze, ...K.grammar, ...K.continuations, ...K.word_formation, ...K.writing, ...K.lectures].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const l of B.LEVELS) assert.equal(B.ofLevel(K.cloze, l).length, 24);
});

test('every word with a practice line builds a question from its own checked wrong options', () => {
  assert.equal(VOCAB.length, Object.keys(WP.WORDS).length, 'every practice line belongs to a word of the list');
  assert.ok(VOCAB.length >= 400);
  for (const w of VOCAB) {
    assert.equal(new Set(w.distractors).size, 3, w.word);
    assert.match(w.sample_sentence, new RegExp('\\b' + w.word + '\\b', 'i'), w.word + ': the sentence must hold the word as it stands in the list');
    const q = EX.buildQuestion(w, LIST);
    assert.ok(q.options_he.every(Boolean), w.word + ': every option has a Hebrew meaning');
    assert.equal(new Set(q.options).size, 4, w.word);
    assert.ok(q.options.includes(q.answer), w.word);
    assert.equal(q.level, w.level);
  }
});

test('rounds bring what was not met yet, until everything was met once', () => {
  const storage = fakeStore();
  const met = new Set();
  for (let round = 0; round < Math.ceil(VOCAB.length / 20); round++) {
    const items = B.pickFresh('word', VOCAB, 20, { storage, random: seeded(round + 1) });
    items.forEach((w) => { met.add(w.id); B.markSeen('word', w.id, storage); });
  }
  assert.equal(met.size, VOCAB.length);
});

test('placement: 12 questions from easy to hard, and the level follows the answers', () => {
  const items = B.buildPlacement({ cloze: K.cloze, restatements: REST }, { storage: fakeStore(), random: seeded(7) });
  assert.deepEqual(items.map((q) => q.level || q.difficulty), B.LEVELS.flatMap((l) => [l, l, l, l]));
  const place = (n) => B.gradePlacement(items, items.map((_, i) => i < n));
  assert.equal(place(12).level, 'C_advanced');
  assert.equal(place(0).level, 'A_foundational');
  assert.equal(place(7).level, 'B_intermediate');
  const storage = fakeStore();
  assert.equal(B.loadPlacement(storage), null);
  B.savePlacement(place(12), storage);
  assert.equal(B.loadPlacement(storage).level, 'C_advanced');
});

test('estimate: a range inside 50-150, nothing under ten answers, hard questions weigh more', () => {
  const run = (level, right, n) => Array.from({ length: n }, (_, i) => ({ level, correct: i < right }));
  assert.equal(B.estimate(run('B_intermediate', 5, 9)), null);
  assert.ok(B.estimate(run('C_advanced', 10, 10)).score > B.estimate(run('A_foundational', 10, 10)).score);
  for (const n of [0, 5, 10]) {
    const e = B.estimate(run('B_intermediate', n, 10));
    assert.ok(e.low >= 50 && e.high <= 150 && e.low < e.high);
  }
  const src = { vocab: VOCAB, cloze: K.cloze, restatements: REST, passages: PASSAGES };
  assert.equal(B.levelOfCard('cloze:' + K.cloze[0].id, src), K.cloze[0].level);
  assert.equal(B.levelOfCard('new:' + K.grammar[0].id, src), null, 'experimental chapters never move it');
  const basic = VOCAB.find((w) => w.word === 'want');
  assert.equal(B.levelOfCard(String(basic.id), src), null, 'basic everyday words never move it');
  const few = B.estimateView(B.estimateFromAttempts([{ mode: 'cloze', cardId: String(VOCAB[0].id), correct: true }], src));
  assert.equal(few.score, '–');
  assert.match(few.description, /עוד 9 שאלות/);
  const many = B.estimateView(B.estimateFromAttempts(VOCAB.slice(0, 12).map((w) => ({ mode: 'cloze', cardId: String(w.id), correct: true })), src));
  assert.match(many.score, /^\d+–\d+$/);
  assert.match(many.description, /לא ציון רשמי/);
});

test('typed answers: exact form, any case, and a one-letter slip is named', () => {
  const q = { base: 'decide', answers: ['decision'] };
  assert.equal(B.checkTyped(q, ' Decision ').correct, true);
  assert.deepEqual([B.checkTyped(q, 'decison').correct, B.checkTyped(q, 'decison').close], [false, true]);
  assert.equal(B.checkTyped(q, 'decide').sameAsBase, true);
  assert.equal(B.checkTyped(q, '  ').empty, true);
});

test('writing check: length, connectors and study words, never a score', () => {
  const a = B.analyzeWriting('i think it is good.However, it is is crucial', [{ word: 'crucial' }]);
  assert.equal(a.inRange, false);
  assert.deepEqual(a.connectors, ['however']);
  assert.deepEqual(a.examWords, ['crucial']);
  assert.ok(a.notes.length >= 4);
  assert.equal('score' in a, false);
});

test('full exam: official chapters and times, level moves with the answers, experimental chapters do not count', () => {
  const pools = { cloze: K.cloze, restatement: REST, reading: PASSAGES, lecture: K.lectures, continuation: K.continuations, word_formation: K.word_formation, grammar: K.grammar, writing: K.writing };
  const play = (right, seed) => {
    const random = seeded(seed);
    const run = AM.createRun(pools, { random, prepare: (q) => B.prepare(q, random) });
    const levels = [];
    for (let s = AM.nextSection(run); s; s = AM.nextSection(run)) {
      levels.push([s.type, s.minutes, s.questions.length, s.level]);
      AM.finishSection(run, s.questions.map(() => right));
    }
    return { levels, g: AM.summarizeRun(run) };
  };
  for (let seed = 1; seed < 40; seed++) {
    const good = play(true, seed), bad = play(false, seed);
    assert.deepEqual(good.levels.slice(0, 6).map((l) => l.slice(0, 3)), [['cloze', 4, 4], ['cloze', 4, 4], ['reading', 15, 5], ['restatement', 6, 3], ['restatement', 6, 3], ['cloze', 4, 4]]);
    assert.ok(good.levels.length === 7 || good.levels.length === 8);
    assert.deepEqual([good.g.correct, good.g.total, bad.g.correct], [23, 23, 0]);
    assert.ok(B.estimate(good.g.answers, 1).score > B.estimate(bad.g.answers, 1).score + 40);
  }
});

test('the page offers every chapter type of the exam', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of ['exam-type-cloze', 'exam-type-restatement', 'exam-type-reading', 'exam-type-new', 'exam-type-amirnet',
    'new-mode-lecture', 'new-mode-continuation', 'new-mode-word_formation', 'new-mode-grammar', 'new-mode-writing']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.doesNotMatch(html, /רמה C \(פטור\)/);
});

test('a round in progress comes back until it is finished, replaced or too old', () => {
  const data = {};
  const storage = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
  const at = (now) => ({ storage, now });
  const hour = 3600000, t0 = 1e12;
  assert.equal(B.latestRound(at(t0)), '');
  B.saveRound('cloze:quick', { at: 3, given: ['a', 'b', 'c'] }, at(t0));
  B.saveRound('amirnet', { at: 1 }, at(t0 + 1));
  assert.deepEqual(B.loadRound('cloze:quick', at(t0 + hour)), { at: 3, given: ['a', 'b', 'c'] });
  assert.equal(B.latestRound(at(t0 + hour)), 'amirnet');
  // The exam waits three hours, practice waits a day.
  assert.equal(B.loadRound('amirnet', at(t0 + 4 * hour)), null);
  assert.equal(B.latestRound(at(t0 + 4 * hour)), 'cloze:quick');
  assert.equal(B.loadRound('cloze:quick', at(t0 + 25 * hour)), null);
  B.dropRound('cloze:quick', at(t0 + hour));
  assert.equal(B.loadRound('cloze:quick', at(t0 + hour)), null);
  // Only the newest rounds are kept.
  for (let i = 0; i < 9; i++) B.saveRound('r' + i, { i }, at(t0 + hour + i));
  assert.deepEqual([B.loadRound('r3', at(t0 + hour + 9)), B.loadRound('r4', at(t0 + hour + 9))], [null, { i: 4 }]);
  // Broken or blocked storage never stops the page.
  data[B.ROUNDS_KEY] = '{oops';
  assert.equal(B.latestRound(at(t0)), '');
  assert.equal(B.saveRound('x', {}, { storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } }), false);
});

test('the page returns to a round after a refresh without counting its answers twice', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const html = read('index.html'), ui = read('src/exam_ui.js'), shell = read('src/ui_shell.js');
  assert.match(html, /const last = EB\.latestRound\(\);\s*if \(last\) openRound\(last\);/);
  assert.match(html, /if \(!again && typeof window\.recordQuizAttempt === 'function'\)/);
  assert.match(ui, /if \(!again\) \{ ctx\.record\(q, 'new', right, i\); keep\(i\); \}/);
  assert.match(shell, /hash === '#quiz' && bank && bank\.latestRound\(\)\) return;/);
});
