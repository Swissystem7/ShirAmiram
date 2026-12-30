// ShirAmiram — Unit Tests for Spaced Repetition Flashcards (Leitner SRS Engine)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRS = require('../src/srs_leitner.js');
const root = path.join(__dirname, '..');
const jsonPath = path.join(root, 'data/imports/amiram_vocab_full.json');
const vocab = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

test('1. initProgress initializes card in Box 1 with 0 reviews', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const prog = SRS.initProgress(101, now);
  assert.equal(prog.wordId, '101');
  assert.equal(prog.box, 1);
  assert.equal(prog.dueAt, now.toISOString());
  assert.equal(prog.reviewCount, 0);
  assert.equal(prog.correctCount, 0);
});

test('2. "again" resets card to Box 1 immediately', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const existing = { wordId: '101', box: 4, reviewCount: 5, correctCount: 4 };
  const next = SRS.calculateNextState(existing, 'again', now);
  assert.equal(next.box, 1);
  assert.equal(next.dueAt, now.toISOString());
  assert.equal(next.reviewCount, 6);
  assert.equal(next.correctCount, 4);
});

test('3. "hard" stays in current box with shortened interval', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const existing = { wordId: '101', box: 3, reviewCount: 2, correctCount: 2 };
  const next = SRS.calculateNextState(existing, 'hard', now);
  assert.equal(next.box, 3);
  const due = new Date(next.dueAt);
  assert.ok(due > now);
  assert.equal(next.reviewCount, 3);
});

test('4. "good" advances one box with standard interval', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const existing = { wordId: '101', box: 2, reviewCount: 2, correctCount: 2 };
  const next = SRS.calculateNextState(existing, 'good', now);
  assert.equal(next.box, 3);
  const diffDays = Math.round((new Date(next.dueAt) - now) / (24 * 3600 * 1000));
  assert.equal(diffDays, 3); // Box 3 interval is 3 days
  assert.equal(next.correctCount, 3);
});

test('5. "easy" advances two boxes capped at Box 5', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const existing = { wordId: '101', box: 2, reviewCount: 2, correctCount: 2 };
  const next = SRS.calculateNextState(existing, 'easy', now);
  assert.equal(next.box, 4);

  const existing4 = { wordId: '101', box: 4, reviewCount: 5, correctCount: 5 };
  const next5 = SRS.calculateNextState(existing4, 'good', now);
  assert.equal(next5.box, 5);
  const diffDays = Math.round((new Date(next5.dueAt) - now) / (24 * 3600 * 1000));
  assert.equal(diffDays, 14); // Box 5 interval is 14 days

  const next6 = SRS.calculateNextState(existing4, 'easy', now);
  assert.equal(next6.box, 6); // Capped at Box 6
  const diff6 = Math.round((new Date(next6.dueAt) - now) / (24 * 3600 * 1000));
  assert.equal(diff6, 30); // Box 6 interval is 30 days
});

test('6. createSession prioritizes overdue cards then new cards', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  const past = new Date('2026-11-05T12:00:00Z');
  const future = new Date('2026-11-10T12:00:00Z');

  const progressMap = {
    '1': { wordId: '1', box: 2, dueAt: past.toISOString() }, // overdue
    '2': { wordId: '2', box: 3, dueAt: future.toISOString() } // not due
  };

  const session = SRS.createSession(vocab, progressMap, { now, batchSize: 5 });
  assert.equal(session.length, 5);
  assert.equal(session[0].id, 1, 'First card must be overdue card #1');
  assert.ok(!session.some(c => c.id === 2), 'Future card #2 must not be in session');
});

test('7. createSession filters accurately by level A, B, and C', () => {
  const sessionA = SRS.createSession(vocab, {}, { level: 'A', batchSize: 10 });
  assert.equal(sessionA.length, 10);
  assert.ok(sessionA.every(c => c.level === 'A_foundational'));

  const sessionB = SRS.createSession(vocab, {}, { level: 'B', batchSize: 10 });
  assert.equal(sessionB.length, 10);
  assert.ok(sessionB.every(c => c.level === 'B_intermediate'));

  const sessionC = SRS.createSession(vocab, {}, { level: 'C', batchSize: 10 });
  assert.equal(sessionC.length, 10);
  assert.ok(sessionC.every(c => c.level === 'C_advanced'));
});

test('8. loadState handles corrupted or empty storage gracefully', () => {
  const mockCorruptStorage = {
    getItem: () => 'invalid-json{{{',
    setItem: () => {}
  };
  const state = SRS.loadState(mockCorruptStorage);
  assert.equal(state.version, 1);
  assert.deepEqual(state.cards, {});
});

test('9. recordReview updates card progress and daily statistics correctly', () => {
  const now = new Date('2026-11-07T12:00:00Z');
  let state = { version: 1, cards: {}, dailyStats: {} };

  state = SRS.recordReview(state, '101', 'good', now);
  assert.equal(state.cards['101'].box, 2);
  assert.equal(state.cards['101'].reviewCount, 1);
  assert.equal(state.cards['101'].correctCount, 1);

  const stats = state.dailyStats['2026-11-07'];
  assert.equal(stats.reviewedCount, 1);
  assert.equal(stats.correctCount, 1);
  assert.equal(stats.goodCount, 1);
  assert.equal(stats.againCount, 0);

  state = SRS.recordReview(state, '101', 'again', now);
  assert.equal(state.cards['101'].box, 1);
  assert.equal(state.cards['101'].reviewCount, 2);
  assert.equal(state.cards['101'].correctCount, 1);

  const updatedStats = state.dailyStats['2026-11-07'];
  assert.equal(updatedStats.reviewedCount, 2);
  assert.equal(updatedStats.correctCount, 1);
  assert.equal(updatedStats.againCount, 1);
  assert.equal(updatedStats.goodCount, 1);
});

test('box 6 is the 30-day box, matching the last interval of spaced_scheduler', () => {
  const Spaced = require('../src/spaced_scheduler.js');
  assert.equal(SRS.MAX_BOX, 6);
  assert.equal(SRS.BOX_INTERVALS_DAYS[6], 30);
  assert.equal(SRS.BOX_INTERVALS_DAYS[6], Spaced.INTERVAL_DAYS[Spaced.INTERVAL_DAYS.length - 1]);
  const now = new Date('2026-12-16T10:00:00Z');
  const top = { wordId: '7', box: 6, reviewCount: 9, correctCount: 9 };
  const again6 = SRS.calculateNextState(top, 'good', now);
  assert.equal(again6.box, 6);
  assert.equal(Math.round((new Date(again6.dueAt) - now) / 86400000), 30);
  const hard6 = SRS.calculateNextState(top, 'hard', now);
  assert.equal(hard6.box, 6);
  assert.equal(Math.round((new Date(hard6.dueAt) - now) / 86400000), 15);
  assert.equal(SRS.calculateNextState(top, 'again', now).box, 1);
});

test('one card per word: song words, missed words and the 300 share one review pile', () => {
  const SRS = require('../src/srs_leitner.js');
  const B = require('../src/exam_bank.js');
  const vocab = [{ id: 7, word: 'crucial', level: 'A_foundational' }, { id: 9, word: 'subtle', level: 'C_advanced' }];
  const now = new Date('2026-12-30T10:00:00Z');
  assert.equal(SRS.cardKey('Crucial', vocab), '7');
  assert.equal(SRS.cardKey('peace', vocab), 'peace');
  // A card that an earlier version saved by the word is found again.
  let state = SRS.tidyKeys({ version: 1, cards: { crucial: { wordId: 'crucial', box: 3, dueAt: '2027-01-05T00:00:00Z' } } }, vocab);
  assert.deepEqual(Object.keys(state.cards), ['7']);
  assert.equal(SRS.queueWord(state, '7', { now }).cards['7'].box, 3, 'adding a known word does not reset it');
  state = SRS.queueWord(state, '7', { now, missed: true });
  assert.deepEqual([state.cards['7'].box, state.cards['7'].dueAt], [1, now.toISOString()]);
  state = SRS.queueWord(state, 'peace', { now });
  const extras = B.reviewWords([{ word: 'peace', translation: 'שלום', example: 'She found peace.' }, { word: 'crucial', translation: 'x' }, { word: 'calm', translation: 'רגוע' }], []);
  const pool = SRS.reviewPool(vocab, extras, state.cards, 'C_advanced');
  assert.deepEqual(pool.map((w) => w.word), ['peace', 'subtle', 'crucial'], 'own level first, and only extra words that were added');
  assert.deepEqual(SRS.createSession(pool, state.cards, { now }).map((w) => w.word), ['peace', 'crucial', 'subtle']);
  const cloze = [{ id: 'sc1', level: 'A_foundational', question: 'He ____ it.', answer: 'Evaded', options: ['Evaded', 'b', 'c', 'd'], options_he: ['התחמק', '', '', ''], explanation: '' }];
  assert.deepEqual(['7', 'cloze:sc1', 'word:hope', 'reading:rc_1_q2'].map((k) => B.wordOfCard(k, vocab, cloze)), ['crucial', 'evaded', 'hope', '']);
  assert.equal(B.reviewWords([], cloze)[0].sample_sentence, 'He Evaded it.');
});
