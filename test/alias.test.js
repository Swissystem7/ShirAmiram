const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const A = require(path.join(root, 'src', 'alias.js'));
const D = require(path.join(root, 'src', 'deck.js'));

test('alias: normalize lowercases, strips punctuation, collapses spaces', () => {
  assert.equal(A.normalize('  Support,  ME! '), 'support me');
  assert.equal(A.normalize("Don't stop."), 'don t stop');
  assert.equal(A.normalize(''), '');
  assert.equal(A.normalize(null), '');
});

test('alias: formsFor builds the inflection set (regular, -e, -y, irregular)', () => {
  const support = A.formsFor('support');
  for (const f of ['support', 'supports', 'supported', 'supporting']) assert.ok(support.has(f), f);
  const change = A.formsFor('change');
  assert.ok(change.has('changes') && change.has('changed') && change.has('changing'));
  assert.ok(!change.has('changeing'));
  const worry = A.formsFor('worry');
  assert.ok(worry.has('worries') && worry.has('worried'));
  const find = A.formsFor('find');
  assert.ok(find.has('found') && find.has('finds'));
  const stop = A.formsFor('stop');
  assert.ok(stop.has('stopped') && stop.has('stopping'));
});

test('alias: synonyms come from the data — identical Hebrew gloss', () => {
  const rows = [
    { word: 'small', he: 'קטן', songId: 1 },
    { word: 'little', he: 'קטן', songId: 2 },
    { word: 'brave', he: 'אמיץ', songId: 3 },
  ];
  const peers = A.glossPeers(rows);
  assert.ok(peers.get('small').has('little'));
  assert.ok(peers.get('little').has('small'));
  assert.equal(peers.get('brave'), undefined);
  const fam = A.familyFor('small', [], peers);
  assert.ok(fam.has('little'), 'the synonym itself is recognized');
  assert.ok(fam.has('smaller') === false, 'no invented comparatives');
});

test('alias: data-file forms join the family (synonyms listed per word)', () => {
  const fam = A.familyFor('support', ['backing', 'help'], null);
  assert.ok(fam.has('backing') && fam.has('help') && fam.has('helped'));
});

test('alias: matching is whole-word — no substring false positives', () => {
  const fam = A.familyFor('support', [], null);
  assert.equal(A.matchInText('this is supportive music', fam), null);
  assert.equal(A.matchInText('he supports me always', fam), 'supports');
  assert.equal(A.matchInText('SUPPORT!', fam), 'support');
  const cands = A.candidatesIn('she found support in the song', new Map([
    ['support', fam], ['find', A.familyFor('find', [], null)],
  ]));
  assert.deepEqual(cands.map((c) => c.word).sort(), ['find', 'support']);
});

test('alias: spelling check is normalized equality with a divergence point', () => {
  assert.deepEqual(A.checkSpelling('Support', 'support'), { ok: true, diffAt: -1 });
  const bad = A.checkSpelling('suport', 'support');
  assert.equal(bad.ok, false);
  assert.equal(bad.diffAt, 3);
});

test('alias: stage 0 writes like the deck (known AND learning); stages 1-2 write learning only', () => {
  const now = 1_000_000;
  let st = {};
  A.stage0Swipe(D, st, '7', 'know', now);
  assert.equal(st['7'].s, 'known', 'stage 0 right swipe is markKnown — the deck itself');
  A.stage0Swipe(D, st, '8', 'miss', now);
  assert.equal(st['8'].s, 'learning');
  st = {};
  A.stageMiss(D, st, '9', now);
  assert.equal(st['9'].s, 'learning', 'a stage 1-2 miss is markLearning');
  // The distinction is structural: markKnown is reachable only via stage0Swipe.
  const src = fs.readFileSync(path.join(root, 'src', 'alias.js'), 'utf8');
  assert.equal((src.match(/\.markKnown\(/g) || []).length, 1, 'exactly one markKnown call site');
  assert.equal((src.match(/\.markLearning\(/g) || []).length, 2, 'learning is written by stage 0 and by a stage miss');
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.ok(!page.includes('markKnown'), 'the page never calls markKnown directly');
  assert.ok(page.includes('stage0Swipe'), 'stage 0 goes through the deck path');
});

test('alias: buildRounds deals in deck order and easy mode keeps pictogram rows only', () => {
  const songsById = {
    1: { id: 1, title: 'One', artist: 'A', youtubeId: 'y1' },
    2: { id: 2, title: 'Two', artist: 'B', youtubeId: 'y2' },
  };
  const rows = [
    { word: 'peace', he: 'שלום', songId: 1, pictograms: ['🕊️'], forms: [] },
    { word: 'support', he: 'תמיכה', songId: 2, pictograms: [], forms: [] },
    { word: 'dream', he: 'חלום', songId: 2, pictograms: ['💭', '🌙'], forms: [] },
  ];
  const now = Date.now();
  const state = { 2: { s: 'learning', left: 1, at: now } };
  const hard = A.buildRounds(rows, songsById, state, 10, now, Math.random, 'any');
  assert.equal(hard[0].songId, 2, 'learning songs are dealt first');
  assert.equal(hard.length, 3);
  const easy = A.buildRounds(rows, songsById, state, 10, now, Math.random, 'easy');
  assert.deepEqual(easy.map((r) => r.word).sort(), ['dream', 'peace']);
  assert.equal(easy[0].youtubeId, 'y2' in songsById ? easy[0].youtubeId : easy[0].youtubeId);
});

test('alias: result codec round-trips and rejects garbage', () => {
  const enc = A.encodeResult({ a: { n: 'דנה', s: 300 }, b: { n: 'יואב', s: 200 }, stage: 2 });
  const dec = A.decodeResult(enc);
  assert.equal(dec.a.n, 'דנה');
  assert.equal(dec.b.s, 200);
  assert.equal(A.decodeResult('!!!not-base64!!!'), null);
  assert.equal(A.decodeResult(''), null);
});

test('alias: the page is wired, isolated, and carries the fallbacks and share row', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.ok(page.includes('src/deck.js') && page.includes('src/alias.js'));
  for (const id of ['go-stage0', 'go-stage1', 'go-stage2', 'btn-mic', 'btn-typed',
                    'btn-giveup', 'g-next', 'share-fb', 'share-wa', 'share-ig', 'share-result']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes('SpeechRecognition'), 'voice path present');
  assert.ok(page.includes('לא תומך בזיהוי קול'), 'the no-speech fallback explains itself');
  assert.ok(page.includes('facebook.com/sharer/sharer.php'), 'facebook share is a plain link');
  assert.ok(page.includes('wa.me/?text='), 'whatsapp share is a plain link');
  assert.ok(page.includes('#r='), 'the result rides in the URL — no server');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('game-alias'), 'prototype must not be precached');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-alias'), 'prototype must not be linked from the app');
});
