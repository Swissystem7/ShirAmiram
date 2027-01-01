const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const Duel = require('../src/duel.js');
const D = require('../src/deck.js');
const content = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/content_v2.json'), 'utf8'));

function seededRng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('pickCards deals the deck learning pile first, then fresh songs', () => {
  const state = {
    6: { s: 'learning', left: 2, at: 100 },
    14: { s: 'learning', left: 1, at: 200 },
    1: { s: 'known', left: 0, at: 300 }
  };
  const out = Duel.pickCards(content.songs, state, 6, 1000, seededRng(9));
  assert.equal(out.cards.length, 6);
  assert.equal(out.fromLearning, 2);
  assert.deepEqual(out.cards.slice(0, 2).map((c) => c.songId).sort((a, b) => a - b), [6, 14]);
  assert.ok(out.cards.slice(0, 2).every((c) => c.source === 'learning'));
  assert.ok(out.cards.slice(2).every((c) => c.source === 'fresh'));
  for (const c of out.cards) {
    assert.equal(c.options.length, 3);
    assert.equal(c.options[c.answerIndex], c.word);
    assert.ok(c.line.includes('_____'));
  }
});

test('with an empty deck state the duel still deals a full fresh pile', () => {
  const out = Duel.pickCards(content.songs, {}, 10, 1000, seededRng(2));
  assert.equal(out.cards.length, 10);
  assert.equal(out.fromLearning, 0);
});

test('a missed duel card stays learning in the shared deck state', () => {
  const store = {};
  const storage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  };
  const state = D.loadState(storage);
  D.markLearning(state, 6, 100);
  D.saveState(storage, state);
  const before = D.loadState(storage)['6'].left;
  const again = D.loadState(storage);
  D.markLearning(again, 6, 200);
  D.saveState(storage, again);
  assert.equal(D.loadState(storage)['6'].s, 'learning');
  assert.equal(D.loadState(storage)['6'].left, before + 1);
});

test('the duel page is standalone, strengthened like the family, and not wired into the app', () => {
  const page = fs.readFileSync(path.join(root, 'game-duel.html'), 'utf8');
  for (const marker of ['src/duel.js', 'src/fill_line.js', 'src/deck.js', 'אב־טיפוס', 'markLearning', 'g-cover-img', 'i.ytimg.com/vi/', 'pulse-ok', 'shake', 'pass-go', 'g-segments', '#78B685',
    // quality pass: keyboard focus visibility and management, atomic
    // announcements, bidi-isolated player names, measured caption colour
    ':focus-visible', 'aria-atomic="true"', "b.lang = 'en'", 'decoding="async"', '#e8eef6', "createElement('bdi')", "$('pass-go').focus()", "$('g-next').focus()"]) {
    assert.ok(page.includes(marker), 'missing marker: ' + marker);
  }
  assert.ok(!page.includes("innerHTML = '<bdi>'"), 'player names must not be concatenated into innerHTML');
  assert.ok(!page.includes("'<span class=\"ok\">נכון, <bdi>'"), 'player names must not be concatenated into innerHTML');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('game-duel'), 'prototype must not be precached');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-duel'), 'prototype must not be linked from the app');
});

test('duel: speaks the Alias language — volt tokens, album cover, disc', () => {
  const page = fs.readFileSync(path.join(root, 'game-duel.html'), 'utf8');
  assert.ok(page.includes('--bg:#0B110C'), 'the volt dark background');
  assert.ok(!page.includes('#a78bfa'), 'the old prototype purple is gone');
  assert.ok(page.includes('--p2:#F7A973'), 'player two takes the volt warm orange');
  assert.ok(page.includes('max-height:460px'), 'the cover band is the album band, flexing to fill the screen');
  assert.ok(page.includes('class="disc"'), 'the vinyl disc rides on the artwork');
  assert.ok(page.includes('prefers-reduced-motion'), 'motion still respects reduced motion');
});

test('duel: the deal is spread — never the same song or artist twice in a row', () => {
  const out = Duel.pickCards(content.songs, {}, 10, 5000, seededRng(3));
  assert.strictEqual(out.cards.length, 10);
  for (let i = 1; i < out.cards.length; i++) {
    assert.notStrictEqual(out.cards[i].songId, out.cards[i - 1].songId, 'same song back to back at ' + i);
    assert.notStrictEqual(out.cards[i].artist, out.cards[i - 1].artist, 'same artist back to back at ' + i);
  }
  const page = fs.readFileSync(path.join(root, 'game-duel.html'), 'utf8');
  assert.ok(page.includes('height:100dvh'), 'the page is a viewport-height column');
  assert.ok(page.includes('#setup .primary{ margin-top:auto; }'), 'the start button pins to the bottom of the full-height setup card');
});

test('duel: the setup screen previews the first three dealt cards', () => {
  const page = fs.readFileSync(path.join(root, 'game-duel.html'), 'utf8');
  assert.ok(page.includes('id="setup-peek"'), 'the setup screen has a peek area');
  assert.ok(page.includes("picked.cards.slice(0, 3)"), 'the peek renders the actual first three cards of the deal');
});
