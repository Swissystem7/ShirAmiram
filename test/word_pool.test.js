const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const WP = require(path.join(root, 'src/word_pool.js'));
const F = require(path.join(root, 'src/fill_line.js'));
const R = require(path.join(root, 'src/race.js'));
const Duel = require(path.join(root, 'src/duel.js'));
const A = require(path.join(root, 'src/alias.js'));
const D = require(path.join(root, 'src/deck.js'));
const CA = require(path.join(root, 'src/cover_art.js'));

function loadBank() {
  const src = fs.readFileSync(path.join(root, 'src/amiram_vocab_data.js'), 'utf8');
  return JSON.parse(src.match(/var data = (\[[\s\S]*?\]);/)[1]);
}

test('word pool: the unified pool is the real union — bank words plus song words, derived from the files', () => {
  const bank = loadBank();
  const clues = JSON.parse(fs.readFileSync(path.join(root, 'data/alias_clues.json'), 'utf8'));
  const content = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/content_v2.json'), 'utf8'));
  const aliasRows = JSON.parse(fs.readFileSync(path.join(root, 'data/alias-words.json'), 'utf8'));

  const bankEntries = WP.bankEntries(bank, clues);
  assert.equal(bankEntries.length, bank.length, 'every bank word enters the pool');
  assert.ok(bankEntries.every((e) => e.songId === null && e.title === 'מילון אמיר״ם' && e.artist === ''));
  const achieve = bankEntries.find((e) => e.word === 'achieve');
  assert.equal(achieve.def, 'to succeed in getting something after hard work', 'the clue definition rides along');
  assert.ok(achieve.synonyms.includes('accomplish'), 'the clue synonyms ride along');

  const merged = WP.mergeEntries(WP.songEntries(content, aliasRows), bankEntries);
  const bankWords = new Set(bank.map((b) => b.word.toLowerCase()));
  const songWords = new Set(aliasRows.map((r) => r.word.toLowerCase()));
  const union = new Set([...bankWords, ...songWords]);
  assert.equal(WP.uniqueWordCount(merged), union.size, 'the pool is exactly the union of the two real sets');
  assert.ok(bank.length >= 600 && union.size > bank.length, 'the union exceeds the bank alone — the song words are in too');
  assert.ok(merged.some((e) => e.songId !== null && e.title && e.artist), 'song entries keep their song');
});

test('word pool: a word hash is stable, and word covers differ per word', () => {
  assert.equal(WP.hashWord('peace'), WP.hashWord('peace'));
  assert.notEqual(WP.hashWord('peace'), WP.hashWord('wisdom'));
  assert.equal(CA.backgroundFor('peace'), CA.backgroundFor('peace'), 'a songless word always gets the same generated cover');
  assert.notEqual(CA.backgroundFor('peace'), CA.backgroundFor('wisdom'));
  assert.ok(CA.backgroundFor(1).includes('hsl(47,'), 'numeric song ids keep their original hue math');
});

const bankFixture = [
  { word: 'presume', he: 'לשער', emoji: [], parts: [], variants: [], example: 'Under the law, a person is presumed innocent.', explanation: '', songId: null, bankId: 501, title: 'מילון אמיר״ם', artist: '', youtubeId: null },
  { word: 'rapid', he: 'מהיר', emoji: [], parts: [], variants: [], example: 'The rapid river swept the boat away.', explanation: '', songId: null, bankId: 502, title: 'מילון אמיר״ם', artist: '', youtubeId: null },
  { word: 'ancient', he: 'עתיק', emoji: [], parts: [], variants: [], example: 'The ancient city walls still stand.', explanation: '', songId: null, bankId: 503, title: 'מילון אמיר״ם', artist: '', youtubeId: null },
  { word: 'silent', he: 'שקט', emoji: [], parts: [], variants: [], example: 'The room stayed silent all night.', explanation: '', songId: null, bankId: 504, title: 'מילון אמיר״ם', artist: '', youtubeId: null },
];
const songFixture = [
  { word: 'change', he: 'שינוי', emoji: [], parts: [], variants: [], example: 'The seasons changed overnight.', explanation: '', songId: 2, bankId: null, title: 'Song Two', artist: 'Someone', youtubeId: null },
];

test('fill-line entry rounds: a bank word blanks even in an inflected form; a song word still needs its exact form', () => {
  const rounds = F.buildEntryRounds(bankFixture.concat(songFixture), 10, () => 0.42);
  const presume = rounds.find((r) => r.word === 'presume');
  assert.ok(presume, 'the bank word with an inflected sample still plays');
  assert.ok(presume.line.includes('_____'), 'the inflected form is what gets blanked');
  assert.equal(presume.songId, null);
  assert.equal(presume.title, 'מילון אמיר״ם');
  assert.ok(!rounds.some((r) => r.word === 'change'), 'the song exclusion rule is unchanged: exact form only');
});

test('race entry rounds: bank words race with distractors from other groups', () => {
  const rounds = R.buildEntryRounds(bankFixture, 4, () => 0.42);
  assert.equal(rounds.length, 4);
  for (const r of rounds) {
    assert.equal(r.options.length, 4);
    assert.equal(r.options[r.answerIndex], r.word);
    assert.equal(r.songId, null);
  }
});

test('duel entry cards: bank cards carry the dictionary label; learning songs still lead', () => {
  const songs = [{ id: 2, title: 'Song Two', artist: 'Someone', highlight_words: [{ word: 'change', he: 'שינוי', example: 'A change is coming now.' }] }];
  const entries = songFixture.map((e) => ({ ...e, example: 'A change is coming now.' })).concat(bankFixture);
  const state = { 2: { s: 'learning', left: 1, at: 1 } };
  const { cards, fromLearning } = Duel.pickEntryCards(entries, songs, state, 5, 1000, () => 0.42);
  assert.ok(cards.some((c) => c.songId === null && c.title === 'מילון אמיר״ם'), 'a bank card is in the deal');
  assert.ok(cards.some((c) => c.word === 'presume' && c.line.includes('_____')), 'the inflected bank card blanks');
  assert.equal(fromLearning, 1, 'the learning song card is counted');
  assert.equal(cards[0].source, 'learning', 'the learning card leads the deal');
});

test('alias buildRounds: songless rows deal in stages 1-2, never in the deck stage', () => {
  const rows = [
    { word: 'peace', he: 'שלום', songId: 1, emoji: ['🕊️'], variants: [], parts: [] },
    { word: 'rapid', he: 'מהיר', songId: null, emoji: ['⚡', '🏃'], variants: [], parts: [] },
    { word: 'opaque', he: 'אטום', songId: null, emoji: [], variants: [], parts: [] },
  ];
  const songsById = { 1: { id: 1, title: 'Imagine', artist: 'John Lennon', youtubeId: '' } };
  const any = A.buildRounds(rows, songsById, {}, 10, Date.now(), () => 0.42, 'any');
  assert.ok(any.some((r) => r.word === 'rapid' && r.title === 'מילון אמיר״ם'), 'stage 2 deals bank words with the dictionary label');
  assert.ok(any.some((r) => r.word === 'opaque'), 'stage 2 deals bank words without pictograms too');
  const easy = A.buildRounds(rows, songsById, {}, 10, Date.now(), () => 0.42, 'easy');
  assert.ok(easy.some((r) => r.word === 'rapid'), 'stage 1 deals bank words that have pictograms');
  assert.ok(!easy.some((r) => r.word === 'opaque'), 'stage 1 still requires pictograms');
  const deck = A.buildRounds(rows, songsById, {}, 10, Date.now(), () => 0.42, 'deck');
  assert.ok(deck.every((r) => r.songId !== null), 'stage 0 stays the song deck only');
});

test('games are wired to the unified pool — scripts, bank data and entry builders', () => {
  for (const page of ['game-alias.html', 'game-fill-line.html', 'game-race.html', 'game-duel.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.ok(html.includes('src/word_pool.js'), page + ' loads the pool module');
    assert.ok(html.includes('src/amiram_vocab_data.js'), page + ' loads the bank');
    assert.ok(html.includes('bankEntries'), page + ' builds bank entries');
    assert.ok(!html.includes('buildRounds(content.songs'), page + ' no longer builds rounds from songs alone');
  }
  const alias = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.ok(alias.includes('מהן ממילון אמיר״ם'), 'the pool caption names the dictionary share');
  assert.ok(alias.includes('יש מילים חדשות במאגר'), 'the smart-start button names the reason in words');
  assert.ok(!alias.includes('עוד ' + "' + p.fresh + '"), 'the button never repeats the progress-line count');
  assert.ok(!alias.includes('rec.count'), 'no caption reads the deck-only recommendation count');
  assert.ok(!alias.includes('למיין בחפיסה'), 'the old deck wording is gone');
  assert.ok(!/במאגר 113|113 מילים/.test(alias), 'no caption stays frozen at 113');
});
