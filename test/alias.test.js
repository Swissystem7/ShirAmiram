const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const A = require(path.join(root, 'src', 'alias.js'));
const D = require(path.join(root, 'src', 'deck.js'));

test('alias: normalizeRow maps the data-file fields to the game fields', () => {
  const row = A.normalizeRow({
    word: 'friendship', he: 'חברות', songId: 10,
    emoji: ['👯', '🤝'], variants: ['friendships', 'bond'], parts: ['friend', 'ship'],
  });
  assert.deepEqual(row.pictograms, ['👯', '🤝']);
  assert.deepEqual(row.forms, ['friendships', 'bond']);
  assert.deepEqual(row.parts, ['friend', 'ship']);
  const plain = A.normalizeRow({ word: 'peace', he: 'שלום', songId: 1, emoji: [], variants: [], parts: [] });
  assert.equal(plain.parts, null, 'an empty parts list means the word does not split');
});

test('alias: stage 0 writes like the deck — markKnown AND markLearning', () => {
  const now = 1_000_000;
  const st = {};
  A.stage0Swipe(D, st, '7', 'know', now);
  assert.equal(st['7'].s, 'known', 'a right swipe is markKnown — stage 0 is the deck itself');
  A.stage0Swipe(D, st, '8', 'miss', now);
  assert.equal(st['8'].s, 'learning', 'a left swipe is markLearning');
  // The distinction is structural: exactly one markKnown call site exists,
  // inside stage0Swipe; the later game stages write markLearning only.
  const src = fs.readFileSync(path.join(root, 'src', 'alias.js'), 'utf8');
  assert.equal((src.match(/\.markKnown\(/g) || []).length, 1, 'exactly one markKnown call site');
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.ok(!page.includes('markKnown'), 'the page never calls markKnown directly');
  assert.ok(page.includes('stage0Swipe'), 'stage 0 goes through the deck path');
});

test('alias: buildRounds deals in deck order (learning first), one word per song per pass', () => {
  const songsById = {
    1: { id: 1, title: 'One', artist: 'A', youtubeId: 'y1' },
    2: { id: 2, title: 'Two', artist: 'B', youtubeId: 'y2' },
  };
  const rows = [
    { word: 'peace', he: 'שלום', songId: 1, emoji: ['🕊️'], variants: [], parts: [] },
    { word: 'support', he: 'תמיכה', songId: 2, emoji: [], variants: [], parts: [] },
    { word: 'dream', he: 'חלום', songId: 2, emoji: ['💭'], variants: [], parts: [] },
  ];
  const now = Date.now();
  const state = { 2: { s: 'learning', left: 1, at: now } };
  const rounds = A.buildRounds(rows, songsById, state, 10, now, Math.random, 'any');
  assert.equal(rounds.length, 3);
  assert.equal(rounds[0].songId, 2, 'the learning song is dealt first');
  assert.equal(rounds[0].title, 'Two', 'song meta rides along for the cover band');
  const easy = A.buildRounds(rows, songsById, state, 10, now, Math.random, 'easy');
  assert.deepEqual(easy.map((r) => r.word).sort(), ['dream', 'peace'], 'easy keeps pictogram rows only');
});

test('alias: the real data file loads through normalizeRow end to end', () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'alias-words.json'), 'utf8'));
  assert.equal(data.length, 150, 'one row per highlight-word occurrence');
  const songsById = {};
  const content = JSON.parse(fs.readFileSync(path.join(root, 'data', 'imports', 'content_v2.json'), 'utf8'));
  for (const s of content.songs) songsById[s.id] = { id: s.id, title: s.title, artist: s.artist, youtubeId: s.youtube_id || '' };
  const rounds = A.buildRounds(data, songsById, {}, 10, Date.now(), Math.random, 'any');
  assert.equal(rounds.length, 10);
  assert.ok(rounds.every((r) => r.word && r.he && r.title), 'every round carries word, gloss and song');
});

test('alias: the page is wired and isolated (stage 0 slice)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.ok(page.includes('src/deck.js') && page.includes('src/alias.js'));
  assert.ok(page.includes('data/alias-words.json'), 'the pool comes from the merged data file');
  for (const id of ['go-stage0', 's0-yes', 's0-no', 's0-undo', 's0-left']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes('game-alias'), 'the game must be precached — a fresh install opens it offline');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!index.includes('game-alias'), 'prototype must not be linked from the app');
});

test('alias: normalize and formsFor build the inflection set', () => {
  assert.equal(A.normalize('  Support,  ME! '), 'support me');
  const support = A.formsFor('support');
  for (const f of ['support', 'supports', 'supported', 'supporting']) assert.ok(support.has(f), f);
  const change = A.formsFor('change');
  assert.ok(change.has('changing') && !change.has('changeing'));
  assert.ok(A.formsFor('find').has('found'), 'irregular past joins the set');
  assert.ok(A.formsFor('worry').has('worries'));
});

test('alias: synonyms come from the data — identical Hebrew gloss, plus data variants', () => {
  const rows = [
    { word: 'small', he: 'קטן', songId: 1 }, { word: 'little', he: 'קטן', songId: 2 },
    { word: 'brave', he: 'אמיץ', songId: 3 },
  ];
  const peers = A.glossPeers(rows);
  assert.ok(peers.get('small').has('little'));
  assert.equal(peers.get('brave'), undefined);
  const fam = A.familyFor('support', ['backing'], null);
  assert.ok(fam.has('backing') && fam.has('backing') && fam.has('supports'));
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

test('alias: spelling check and the stage-miss write', () => {
  assert.deepEqual(A.checkSpelling('Support', 'support'), { ok: true, diffAt: -1 });
  assert.equal(A.checkSpelling('suport', 'support').diffAt, 3);
  const st = {};
  A.stageMiss(D, st, '9', 5);
  assert.equal(st['9'].s, 'learning', 'a stage 1-2 miss is markLearning, never markKnown');
});

test('alias: the page carries stage 2 with the voice fallback (slice 2)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  for (const id of ['go-stage2', 'btn-mic', 'btn-typed', 'btn-giveup', 'g-next', 'voice-note']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes('SpeechRecognition'), 'voice path present');
  assert.ok(page.includes('לא תומך בזיהוי קול'), 'the no-speech fallback explains itself');
  assert.ok(page.includes('לא נקלט שום קול'), 'the silent-service watchdog explains itself');
});

test('alias: start-screen progress, last word and stage recommendation', () => {
  const rows = [
    { word: 'peace', he: 'שלום', songId: 1 }, { word: 'dream', he: 'חלום', songId: 1 },
    { word: 'support', he: 'תמיכה', songId: 2 }, { word: 'hope', he: 'תקווה', songId: 3 },
  ];
  const st = { 1: { s: 'known', at: 10 }, 2: { s: 'learning', at: 20 } };
  assert.deepEqual(A.poolProgress(rows, st), { known: 2, learning: 1, fresh: 1, total: 4 });
  const last = A.lastTouchedWord(rows, st);
  assert.equal(last.word, 'support', 'the newest state entry names the last touched word');
  assert.equal(A.recommendStage(rows, st).stage, 0, 'fresh words remain — sort the deck first');
  const st2 = { 1: { s: 'known', at: 10 }, 2: { s: 'learning', at: 20 }, 3: { s: 'known', at: 30 } };
  assert.equal(A.recommendStage(rows, st2).stage, 1, 'nothing fresh — the picture round strengthens learning words');
  const st3 = { 1: { s: 'known', at: 10 }, 2: { s: 'known', at: 20 }, 3: { s: 'known', at: 30 } };
  assert.equal(A.recommendStage(rows, st3).reason, 'known');
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  for (const id of ['prog-bar', 'prog-line', 'last-line', 'go-smart']) {
    assert.ok(page.includes('id="' + id + '"'), id + ' fills the start screen bottom half');
  }
});

test('alias: stage 1 page wiring — pictures, parts, attempts (slice 3)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  for (const id of ['go-stage1', 'st1', 'g-pics', 'h1', 'btn-parts', 'g-parts', 'g-attempts', 'st12']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes("'easy'"), 'stage 1 deals pictogram rows only');
  assert.ok(page.includes('100 - 25 * attempts'), 'stage 1 score decays per attempt, floored by Math.max(25, ...)');
  const rows = [
    { word: 'peace', he: 'שלום', songId: 1 }, { word: 'dream', he: 'חלום', songId: 1 },
    { word: 'support', he: 'תמיכה', songId: 2 }, { word: 'hope', he: 'תקווה', songId: 3 },
  ];
  const st = { 1: { s: 'known', at: 10 }, 2: { s: 'learning', at: 20 }, 3: { s: 'known', at: 30 } };
  assert.equal(A.recommendStage(rows, st).stage, 1, 'with stage 1 live, learning words route to pictures');
});

test('alias: share row is plain links — facebook, whatsapp, instagram copy (slice 4)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  for (const id of ['share-fb', 'share-wa', 'share-ig', 'share-note']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes('facebook.com/sharer/sharer.php?u='));
  assert.ok(page.includes('wa.me/?text='));
  assert.ok(page.includes('מעתיק קישור'), 'the Instagram button says honestly that it copies the link');
  assert.ok(!page.includes('FB.login') && !page.includes('facebook-jssdk'), 'no login SDK, no permissions');
});

test('alias: result codec round-trips Hebrew names and rejects garbage', () => {
  const code = A.encodeResult({ p: ['אבי', 'דנה'], s: [300, 200], w: 0, n: 10, st: 2 });
  assert.deepEqual(A.decodeResult(code), { p: ['אבי', 'דנה'], s: [300, 200], w: 0, n: 10, st: 2 });
  assert.equal(A.decodeResult('garbage!!'), null);
  assert.equal(A.decodeResult(''), null);
});

test('alias: pass-and-play wiring — names, pass screen, winner, result link (slice 5)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  for (const id of ['p1-name', 'p2-name', 'scr-pass', 'pass-name', 'btn-pass', 'btn-copy-result', 'shared-banner']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes("createElement('bdi')"), 'player names enter the DOM as text, never as HTML');
  assert.ok(!/innerHTML\\s*=\\s*[^;]*players/.test(page), 'no player data concatenated into innerHTML');
});

test('alias: stage 1 wears an album cover — the existing band, taller, with disc (slice 6)', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  assert.strictEqual((page.match(/id="g-cover"/g) || []).length, 1, 'exactly one g-cover — the original band');
  assert.ok(page.includes('.cover.album { height:min(308px, 33dvh); min-height:140px; max-height:308px; }'), 'stage 1 stretches the band into a cover, capped by the screen height');
  assert.ok(page.includes("classList.toggle('album', stage === 1)"), 'the album mode is stage-1 only');
  assert.ok(page.includes('class="disc"'), 'a vinyl disc peeks from the sleeve');
  assert.ok(page.includes('prefers-reduced-motion'), 'the disc spin respects reduced motion');
});

test('alias QA: stage 1 hides the answer, pics live off the artwork, Hebrew UI, stage 0 counts swipes', () => {
  const page = fs.readFileSync(path.join(root, 'game-alias.html'), 'utf8');
  // defect 4+5: the Hebrew gloss is the answer in stage 1 — it is hidden,
  // and the pictograms sit in the stage body, not on the album art
  assert.ok(page.includes("$('h1').classList.add('hidden')"), 'stage 1 hides the Hebrew gloss');
  assert.ok(!page.includes('.cover .pics'), 'no pictogram overlay on the cover');
  assert.ok(page.indexOf('id="g-pics"') > page.indexOf('id="st1"'), 'the pictograms live inside the stage-1 body');
  // defect 8: no English placeholder in the Hebrew UI
  assert.ok(!page.includes('or type your description'), 'the English placeholder is gone');
  assert.ok(page.includes('כתבו כאן את התיאור'), 'the placeholder speaks Hebrew');
  // defect 3: stage 0 shows live deck counters, not a frozen score
  assert.ok(page.includes('id="m-deck"') && page.includes('id="d-known"') && page.includes('id="d-missed"'));
  // defect 1: the page is a viewport-height column
  assert.ok(page.includes('height:100dvh'));
});

test('alias QA: the deal is spread — never the same artist twice in a row', () => {
  const content = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/content_v2.json'), 'utf8'));
  const rows = JSON.parse(fs.readFileSync(path.join(root, 'data/alias-words.json'), 'utf8'));
  const songsById = {};
  content.songs.forEach((s) => { songsById[s.id] = { id: s.id, title: s.title, artist: s.artist, youtubeId: s.youtube_id || '' }; });
  for (const n of [10, 30]) {
    const rounds = A.buildRounds(rows, songsById, {}, n, Date.now(), Math.random, 'any');
    assert.strictEqual(rounds.length, n);
    for (let i = 1; i < rounds.length; i++) {
      assert.notStrictEqual(rounds[i].songId, rounds[i - 1].songId, 'same song back to back at ' + i);
      assert.notStrictEqual(rounds[i].artist, rounds[i - 1].artist, 'same artist back to back at ' + i + ' (' + rounds[i].artist + ')');
    }
  }
});
