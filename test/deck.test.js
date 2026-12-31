const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/deck.js');

const root = path.join(__dirname, '..');
const DAY = 24 * 60 * 60 * 1000;
const songs = [1, 2, 3, 4, 5].map((id) => ({ id, title: 'Song ' + id, artist: 'Artist' }));

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('a fresh deck deals every song in order', () => {
  assert.deepEqual(D.buildQueue(songs, {}, 100 * DAY), [1, 2, 3, 4, 5]);
});

test('learning songs lead the deck, most "not yet" first; known songs leave', () => {
  const st = {};
  const now = 100 * DAY;
  D.markLearning(st, 3, now); D.markLearning(st, 3, now + 1000); D.markLearning(st, 1, now);
  D.markKnown(st, 2, now);
  assert.deepEqual(D.buildQueue(songs, st, now), [3, 1, 4, 5]);
});

test('a known mark expires after 30 days and the song returns, longest-ago first', () => {
  const st = {};
  const t0 = 100 * DAY;
  D.markKnown(st, 2, t0);
  D.markKnown(st, 4, t0 + 5 * DAY);
  assert.equal(D.isKnownActive(st[2], t0 + 29 * DAY), true);
  assert.equal(D.isKnownActive(st[2], t0 + 30 * DAY), false);
  assert.deepEqual(D.buildQueue(songs, st, t0 + 31 * DAY), [1, 3, 5, 2]);
  assert.deepEqual(D.buildQueue(songs, st, t0 + 36 * DAY), [1, 3, 5, 2, 4]);
});

test('marks return the previous entry and restore undoes them exactly', () => {
  const st = {};
  const now = 100 * DAY;
  assert.equal(D.markKnown(st, 1, now), null);
  const prev = D.markLearning(st, 1, now + 1);
  assert.deepEqual(prev, { s: 'known', left: 0, at: now });
  D.restore(st, 1, prev);
  assert.deepEqual(st[1], { s: 'known', left: 0, at: now });
  D.restore(st, 1, null);
  assert.equal(st[1], undefined);
  const p2 = D.markLearning(st, 2, now);
  assert.equal(p2, null);
  assert.equal(st[2].left, 1);
  D.markLearning(st, 2, now + 1);
  assert.equal(st[2].left, 2);
});

test('state survives a storage round-trip; corrupt data resets to empty', () => {
  const storage = fakeStorage();
  const st = {};
  D.markKnown(st, 7, 123);
  assert.equal(D.saveState(storage, st), true);
  assert.deepEqual(D.loadState(storage), { 7: { s: 'known', left: 0, at: 123 } });
  storage.setItem(D.KEY, '{not json');
  assert.deepEqual(D.loadState(storage), {});
  storage.setItem(D.KEY, JSON.stringify({ 9: { s: 'bogus' }, 10: { s: 'learning', left: 'x', at: 5 } }));
  assert.deepEqual(D.loadState(storage), { 10: { s: 'learning', left: 0, at: 5 } });
});

test('the songs screen has the deck, its buttons and the module wired in', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const id of ['deck-card', 'deck-yes', 'deck-no', 'deck-undo', 'deck-status', 'deck-new-round']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<script defer src="src\/deck\.js"><\/script>/);
  // Swipe physics + KNOW / NOT-YET layers (the drag upgrade).
  for (const marker of ['deck-stamp-know', 'deck-stamp-notyet', 'KNOW ✓', 'NOT YET', 'FLICK_VELOCITY', 'SWIPE_DISTANCE', 'flyOut', 'performance.now()']) {
    assert.ok(html.includes(marker), 'missing swipe-physics marker: ' + marker);
  }
  assert.ok(sw.includes("'./src/deck.js'"));
  assert.match(html, /נשארו/);
});

test('summarize counts known, learning, fresh and the score from the same state', () => {
  const songs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }];
  const now = 100 * DAY;
  const state = {};
  D.markKnown(state, 'a', now - DAY);
  D.markKnown(state, 'b', now - 29 * DAY); // known, expires within a week
  D.markKnown(state, 'c', now - 31 * DAY); // expired: counts as fresh again
  D.markLearning(state, 'd', now - DAY);
  const sum = D.summarize(songs, state, now);
  assert.equal(sum.total, 5);
  assert.equal(sum.known, 2);
  assert.equal(sum.learning, 1);
  assert.equal(sum.fresh, 2); // d is learning; c expired + e untouched
  assert.equal(sum.expiringSoon, 1);
  assert.equal(sum.score, 2 * 10 + 1 * 2);
  assert.equal(sum.masteryPct, 40);
  const empty = D.summarize([], {}, now);
  assert.equal(empty.masteryPct, 0);
  assert.equal(empty.score, 0);
});

test('the tracking board is wired under the deck', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const id of ['deck-board', 'board-score', 'board-bar-fill', 'board-stats']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(html.includes('D.summarize(songs, state, Date.now())'));
  assert.ok(html.includes('לוח המעקב שלי'));
});
