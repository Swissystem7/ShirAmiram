// The owner's single-pool rule, verified mechanically: fill-line, the
// recognition race, the deck duel and the Alias data file must all draw
// from the SAME pool of (song, highlight word) pairs in
// data/imports/content_v2.json — not as a claim, as a test.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/imports/content_v2.json'), 'utf8'));
const aliasRows = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/alias-words.json'), 'utf8'));
const FillLine = require(path.join(ROOT, 'src/fill_line.js'));
const Race = require(path.join(ROOT, 'src/race.js'));
const Duel = require(path.join(ROOT, 'src/duel.js'));

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pairKey = (songId, word) => songId + '|' + String(word).toLowerCase();
const contentPairs = new Map();
for (const s of content.songs) {
  for (const hw of s.highlight_words || []) contentPairs.set(pairKey(s.id, hw.word), hw);
}

test('alias data: exactly the content pool, one row per pair, glosses in step', () => {
  assert.strictEqual(aliasRows.length, contentPairs.size);
  const seen = new Set();
  for (const r of aliasRows) {
    const k = pairKey(r.songId, r.word);
    assert.ok(contentPairs.has(k), 'alias row not in the content pool: ' + k);
    assert.ok(!seen.has(k), 'duplicate alias row: ' + k);
    seen.add(k);
    assert.strictEqual(r.he, contentPairs.get(k).he, 'gloss drift for ' + k);
    assert.ok(Array.isArray(r.emoji) && r.emoji.length >= 2, 'pictograms missing for ' + k);
    assert.ok(Array.isArray(r.variants) && r.variants.length >= 2, 'variants missing for ' + k);
    assert.ok(Array.isArray(r.parts), 'parts field missing for ' + k);
  }
  assert.strictEqual(seen.size, contentPairs.size);
});

test('fill-line pool: a subset of the same pool, one documented exclusion', () => {
  const rounds = FillLine.buildRounds(content.songs, 100000, mulberry32(7));
  const dealt = new Set(rounds.map((r) => pairKey(r.songId, r.word)));
  for (const k of dealt) assert.ok(contentPairs.has(k), 'fill-line dealt outside the pool: ' + k);
  // Fill-line can only deal a word that appears as a whole word in its own
  // example sentence. Exactly one pair fails that today (song 2, "change");
  // if content changes, this assertion names the new exclusions explicitly.
  const excluded = [...contentPairs.keys()].filter((k) => !dealt.has(k));
  assert.deepStrictEqual(excluded, [pairKey(2, 'change')]);
});

test('race pool: the full pool, nothing outside it', () => {
  const rounds = Race.buildRounds(content.songs, 100000, mulberry32(11));
  const dealt = new Set(rounds.map((r) => pairKey(r.songId, r.word)));
  for (const k of dealt) assert.ok(contentPairs.has(k), 'race dealt outside the pool: ' + k);
  assert.strictEqual(dealt.size, contentPairs.size);
});

test('duel pool: every card it can deal is a pool pair, across seeds and songs', () => {
  const union = new Set();
  const songsSeen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const { cards } = Duel.pickCards(content.songs, {}, 60, 1700000000000, mulberry32(seed));
    for (const c of cards) {
      const k = pairKey(c.songId, c.word);
      assert.ok(contentPairs.has(k), 'duel dealt outside the pool: ' + k);
      union.add(k);
      songsSeen.add(c.songId);
    }
  }
  assert.strictEqual(songsSeen.size, content.songs.length, 'duel never reaches some songs');
  assert.ok(union.size >= 100, 'duel reach suspiciously small: ' + union.size);
});

test('cross-mode: no mode deals a word the Alias data does not carry', () => {
  const aliasKeys = new Set(aliasRows.map((r) => pairKey(r.songId, r.word)));
  const fill = FillLine.buildRounds(content.songs, 100000, mulberry32(3));
  const race = Race.buildRounds(content.songs, 100000, mulberry32(5));
  for (const r of fill.concat(race)) {
    assert.ok(aliasKeys.has(pairKey(r.songId, r.word)), 'mode word missing from alias data: ' + r.word);
  }
});
