// The owner's rule (2027-01-01): a number shown to a user is computed
// from the pool it describes — never typed. These tests fail the day a
// static word count sneaks back into the copy, a fallback constant, or
// the story video. Expected values are computed here from the data
// files themselves, so the tests age with the pool.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const A = require(path.join(root, 'src/alias.js'));

const content = JSON.parse(read('data/imports/content_v2.json'));
const songsUnique = new Set();
for (const s of content.songs) for (const hw of s.highlight_words) songsUnique.add(hw.word.toLowerCase());

test('derived counts: index.html carries no typed word count', () => {
  const page = read('index.html');
  assert.ok(!page.includes('מתוך 300'), 'the home goal line is filled from the bank, not typed');
  assert.ok(!page.includes('(300 מילים)'), 'the levels heading count is filled from the bank');
  assert.ok(!/- 100 מילים/.test(page), 'per-level counts are filled from the bank');
  for (const id of ['levels-total', 'level-a-count', 'level-b-count', 'level-c-count']) {
    assert.ok(page.includes('id="' + id + '"'), id + ' hook exists');
    assert.ok(page.includes("$('" + id + "')"), id + ' is written by the mastery code');
  }
});

test('derived counts: the home screen total has no typed fallback', () => {
  const hs = read('src/home_screen.js');
  assert.ok(!/: 300/.test(hs), 'totalWords must not fall back to a typed 300');
  assert.ok(hs.includes('total > 0'), 'an empty bank renders the number-free line');
});

test('derived counts: the alias pool counts unique words, duplicates stay legitimate', () => {
  const rows = JSON.parse(read('data/alias-words.json'));
  assert.strictEqual(A.uniqueWordCount(rows), songsUnique.size,
    'the alias display count is the unique-word count of the songs pool');
  assert.strictEqual(A.poolProgress(rows, {}).total, songsUnique.size);
  // the same word in two songs: counted once; learning anywhere wins
  const dup = [
    { word: 'hope', he: 'תקווה', songId: 1 }, { word: 'hope', he: 'תקווה', songId: 2 },
    { word: 'peace', he: 'שלום', songId: 1 },
  ];
  const st = { 1: { s: 'known', at: 1 }, 2: { s: 'learning', at: 2 } };
  assert.deepEqual(A.poolProgress(dup, st), { known: 1, learning: 1, fresh: 0, total: 2 },
    'hope counts once as learning; peace counts once as known');
  const page = read('game-alias.html');
  assert.ok(page.includes('A.uniqueWordCount(rows)'), 'the pool note derives its number');
  assert.ok(!page.includes('rows.length + \' מילים'), 'the pool note no longer counts rows');
});

test('derived counts: the story video number matches the songs pool today', () => {
  const script = read('docs/store/story-src/make_story_v2_music.py');
  const m = /text='(\d+) מילים מאמיר/.exec(script);
  assert.ok(m, 'the video script carries its word-count line');
  assert.strictEqual(Number(m[1]), songsUnique.size,
    'the video must be re-rendered when the pool grows — its number is pinned to the pool');
});

test('derived counts: the home goal counts the bank against the dictionary — both numbers derived', () => {
  const H = require(path.join(root, 'src/home_screen.js'));
  const bank = JSON.parse(read('data/imports/amiram_vocab_full.json'));
  const src = JSON.parse(read('data/amiram-source-words.json'));
  const dict = new Set(src.words.map((w) => String(w).toLowerCase().trim()));
  const expected = bank.filter((e) => dict.has(String(e.word).toLowerCase().trim())).length;
  assert.deepEqual(H.dictionaryCoverage(bank, src.words), { inDict: expected, total: src.words.length },
    'coverage is the bank ∩ dictionary count over the dictionary size, computed from the files');
  const hs = read('src/home_screen.js');
  assert.ok(hs.includes('data/amiram-source-words.json'), 'the goal line loads the dictionary snapshot at runtime');
  assert.ok(!/\b196\b/.test(hs), 'the coverage count is never typed');
  assert.ok(!/2654|2,654/.test(hs), 'the dictionary size is never typed');
  assert.ok(!hs.includes('"מתוך " + total + " מילות'), 'the goal line no longer counts the bank against itself');
});
