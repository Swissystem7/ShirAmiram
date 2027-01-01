const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const R = require('../src/race.js');
const D = require('../src/deck.js');
const content = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/content_v2.json'), 'utf8'));

function seededRng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('scoreFor pays 100 base plus up to 100 for the time left', () => {
  assert.equal(R.scoreFor(R.LIMIT_MS), 200);
  assert.equal(R.scoreFor(R.LIMIT_MS / 2), 150);
  assert.equal(R.scoreFor(0), 100);
  assert.equal(R.scoreFor(-50), 100);
  assert.equal(R.scoreFor(999999), 200);
});

test('buildRounds: four options from four different songs, answer once', () => {
  const rounds = R.buildRounds(content.songs, 10, seededRng(11));
  assert.equal(rounds.length, 10);
  const ownerOf = new Map();
  content.songs.forEach((s) => (s.highlight_words || []).forEach((w) => {
    if (!ownerOf.has(w.word.toLowerCase())) ownerOf.set(w.word.toLowerCase(), new Set());
    ownerOf.get(w.word.toLowerCase()).add(s.id);
  }));
  for (const r of rounds) {
    assert.equal(r.options.length, 4);
    assert.equal(r.options[r.answerIndex], r.word);
    assert.equal(new Set(r.options.map((o) => o.toLowerCase())).size, 4);
    assert.ok(r.he, 'the question is the Hebrew meaning');
    // every distractor must be ownable by some song that is not the target's
    for (const opt of r.options) {
      if (opt === r.word) continue;
      const owners = ownerOf.get(opt.toLowerCase()) || new Set();
      assert.ok(Array.from(owners).some((id) => id !== r.songId), 'distractor from another song: ' + opt);
    }
  }
});

test('a missed race word sends its song back to the deck as learning', () => {
  const store = {};
  const storage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  };
  const rounds = R.buildRounds(content.songs, 3, seededRng(4));
  const state = D.loadState(storage);
  D.markLearning(state, rounds[0].songId, 500);
  D.saveState(storage, state);
  assert.equal(D.loadState(storage)[rounds[0].songId].s, 'learning');
});

test('the race page is standalone, strengthened like the family, and not wired into the app', () => {
  const page = fs.readFileSync(path.join(root, 'game-race.html'), 'utf8');
  for (const marker of ['src/race.js', 'src/deck.js', 'אב־טיפוס', 'markLearning', 'g-cover-img', 'i.ytimg.com/vi/', 'pulse-ok', 'shake', 'g-timer-fill', 'g-segments', 'g-streak', 'g-learned-ctx', '#78B685',
    // quality pass: keyboard focus visibility, atomic announcements, named timer,
    // declared language on the English options, measured caption colour
    ':focus-visible', 'aria-atomic="true"', 'role="timer"', "b.lang = 'en'", 'decoding="async"', '#e8eef6', "$('g-next').focus()"]) {
    assert.ok(page.includes(marker), 'missing marker: ' + marker);
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('game-race'), 'prototype must not be precached');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-race'), 'prototype must not be linked from the app');
});

test('race: speaks the Alias language — volt tokens, album cover, disc', () => {
  const page = fs.readFileSync(path.join(root, 'game-race.html'), 'utf8');
  assert.ok(page.includes('--bg:#0B110C'), 'the volt dark background');
  assert.ok(!page.includes('#a78bfa'), 'the old prototype purple is gone');
  assert.ok(page.includes('max-height:308px'), 'the cover band is the album band, flexing to fit the screen');
  assert.ok(page.includes('class="disc"'), 'the vinyl disc rides on the artwork');
  assert.ok(page.includes('prefers-reduced-motion'), 'motion still respects reduced motion');
});

test('race: the deal is spread — never the same song or artist twice in a row', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const rounds = R.buildRounds(content.songs, 10, rng);
  assert.strictEqual(rounds.length, 10);
  for (let i = 1; i < rounds.length; i++) {
    assert.notStrictEqual(rounds[i].songId, rounds[i - 1].songId, 'same song back to back at ' + i);
    assert.notStrictEqual(rounds[i].artist, rounds[i - 1].artist, 'same artist back to back at ' + i);
  }
  const page = fs.readFileSync(path.join(root, 'game-race.html'), 'utf8');
  assert.ok(page.includes('height:100dvh'), 'the page is a viewport-height column');
  assert.ok(page.includes('#game:not([hidden]){ display:flex'), 'the game card flexes to fill the screen');
});
