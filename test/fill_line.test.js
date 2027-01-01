const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const F = require('../src/fill_line.js');
const D = require('../src/deck.js');
const content = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/content_v2.json'), 'utf8'));

function seededRng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('blankOut blanks the whole word only, case-insensitively', () => {
  assert.equal(F.blankOut('She found peace while reading.', 'peace'), 'She found _____ while reading.');
  assert.equal(F.blankOut('Peace comes slowly.', 'peace'), '_____ comes slowly.');
  assert.equal(F.blankOut('A peaceful day.', 'peace'), null);
  assert.equal(F.blankOut('No match here.', 'wisdom'), null);
});

test('buildRounds makes valid rounds from the real content', () => {
  const rounds = F.buildRounds(content.songs, 10, seededRng(7));
  assert.equal(rounds.length, 10);
  for (const r of rounds) {
    assert.equal(r.options.length, 3);
    assert.equal(r.options[r.answerIndex], r.word);
    assert.equal(new Set(r.options.map((o) => o.toLowerCase())).size, 3);
    assert.ok(!new RegExp('\\b' + r.word + '\\b', 'i').test(r.line), 'line must not leak the answer');
    assert.ok(r.line.includes('_____'));
    const song = content.songs.find((s) => s.id === r.songId);
    assert.ok(song, 'round song exists');
    assert.equal(r.youtubeId, song.youtube_id || null);
    assert.ok(r.example.includes(r.word), 'example carries the word in context');
    assert.equal(F.blankOut(r.example, r.word), r.line);
    assert.ok(!(song.highlight_words || []).some((w) => r.options.some((o) => o !== r.word && o.toLowerCase() === w.word.toLowerCase())), 'distractors come from other songs');
  }
});

test('a wrong answer path marks the song as learning in the deck state', () => {
  const store = {};
  const storage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  };
  const rounds = F.buildRounds(content.songs, 3, seededRng(3));
  const state = D.loadState(storage);
  D.markLearning(state, rounds[0].songId, 1000);
  D.saveState(storage, state);
  const back = D.loadState(storage);
  assert.equal(back[rounds[0].songId].s, 'learning');
  const queue = D.buildQueue(content.songs, back, 2000);
  assert.equal(queue[0], rounds[0].songId, 'the missed song leads the next deck round');
});

test('the prototype page exists, is standalone and is not in the service worker', () => {
  const page = fs.readFileSync(path.join(root, 'game-fill-line.html'), 'utf8');
  assert.ok(page.includes('src/fill_line.js'));
  assert.ok(page.includes('src/deck.js'));
  assert.ok(page.includes('אב־טיפוס'));
  assert.ok(page.includes('markLearning'));
  // The owner's three strengthenings: song cover as the card background,
  // felt right/wrong moments (motion + colour pulse), and a used bottom
  // half (progress segments, streak, the learned word in context).
  for (const marker of ['g-cover-img', 'i.ytimg.com/vi/', 'pulse-ok', 'pulse-bad', 'shake', 'g-segments', 'g-streak', 'g-learned-ctx', 'showLearned',
    // quality pass: keyboard focus visibility, atomic announcements, declared
    // language on the English options, measured caption colour
    ':focus-visible', 'aria-atomic="true"', "b.lang = 'en'", 'decoding="async"', '#e8eef6', "$('g-next').focus()"]) {
    assert.ok(page.includes(marker), 'missing strengthening marker: ' + marker);
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('game-fill-line'), 'prototype must not be precached');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-fill-line'), 'prototype must not be linked from the app');
});

test('fill-line: speaks the Alias language — volt tokens, album cover, disc', () => {
  const page = fs.readFileSync(path.join(root, 'game-fill-line.html'), 'utf8');
  assert.ok(page.includes('--bg:#0B110C'), 'the volt dark background');
  assert.ok(!page.includes('#a78bfa'), 'the old prototype purple is gone');
  assert.ok(page.includes('max-height:308px'), 'the cover band is the album band, flexing to fit the screen');
  assert.ok(page.includes('class="disc"'), 'the vinyl disc rides on the artwork');
  assert.ok(page.includes('prefers-reduced-motion'), 'motion still respects reduced motion');
});

test('fill-line: the deal is spread — never the same song or artist twice in a row', () => {
  let seed = 42;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const rounds = F.buildRounds(content.songs, 10, rng);
  assert.strictEqual(rounds.length, 10);
  for (let i = 1; i < rounds.length; i++) {
    assert.notStrictEqual(rounds[i].songId, rounds[i - 1].songId, 'same song back to back at ' + i);
    assert.notStrictEqual(rounds[i].artist, rounds[i - 1].artist, 'same artist back to back at ' + i);
  }
  const page = fs.readFileSync(path.join(root, 'game-fill-line.html'), 'utf8');
  assert.ok(page.includes('height:100dvh'), 'the page is a viewport-height column');
  assert.ok(page.includes('#game:not([hidden]){ display:flex'), 'the game card flexes to fill the screen');
});
