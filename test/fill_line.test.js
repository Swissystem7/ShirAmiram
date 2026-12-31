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
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('game-fill-line'), 'prototype must not be precached');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-fill-line'), 'prototype must not be linked from the app');
});
