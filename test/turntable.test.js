'use strict';
// The record on the home screen: it carries the real lyrics, and the word under the needle is always
// the word of the app's own song at that second.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const A = require('../app.js');
const T = require('../src/turntable.js');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const stripTags = (s) => {
  let prev;
  do {
    prev = s;
    s = s.replace(/<[^>]*>/g, '');
  } while (s !== prev);
  return s;
};

/** The lyric lines of index.html the way src/turntable.js reads them from the page. */
function lyricsFromPage() {
  return [...html.matchAll(/<p class="lyric-line[^"]*"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]
    .split(/(<button[^>]*class="vocab-badge"[^>]*>[^<]*<\/button>|<br>)/)
    .map((part) => ({ t: stripTags(part), w: /vocab-badge/.test(part) })));
}

test('the record holds every word of the song once, in order, and no lyric is lost', () => {
  const lines = lyricsFromPage();
  const pieces = T.wordPieces(lines);
  assert.deepEqual(pieces.map((p) => p[1]).sort(), A.VOCAB.map((v) => v.word).sort());
  assert.deepEqual(pieces[0], ['', 'deliberate', ' steps echo in the night,']);
  assert.deepEqual(pieces[3], ['but ', 'subtle', ' whispers guide our way.']);
  const flat = (s) => s.replace(/\s+/g, '');
  assert.equal(flat(pieces.map((p) => p.join('')).join('')), flat(lines.map((l) => l.map((p) => p.t).join('')).join('')));
});

test('the word under the needle is on the line that the song highlights', () => {
  const n = A.VOCAB.length;
  for (let t = 0; t < A.LOOP_SEC * 2; t += 0.25) {
    const word = T.wordAt(t, n, A.LOOP_SEC);
    assert.equal(Math.floor(word / (n / A.LINES)), A.positionAt(t).line, `second ${t}`);
  }
});

test('the record turns forward without a jump, also where the song starts again', () => {
  const step = 0.02;
  for (let t = 0; t < A.LOOP_SEC; t += step) {
    const d = (T.angleAt(t + step, 8, A.LOOP_SEC) - T.angleAt(t, 8, A.LOOP_SEC) + 1080) % 360;
    assert.ok(d > 0 && d < 3, `turned ${d} degrees at ${t}`);
  }
});

test('moving to a word lands inside its own seconds, with the word in front of the needle', () => {
  const slots = [0, 120, 240, 360, 480, 600, 732.5, 877.5];
  for (let i = 0; i < 8; i++) {
    for (const off of [-30, 0, 25]) {
      const t = T.restTime(i, off, 8, A.LOOP_SEC);
      assert.equal(T.wordAt(t, 8, A.LOOP_SEC), i);
      const miss = (T.angleAt(t, 8, A.LOOP_SEC) - slots[i] - off + 1080) % 360;
      assert.ok(Math.min(miss, 360 - miss) < 1e-6, `word ${i}, ${off} degrees`);
    }
  }
});

test('the gap of a question splits it in two, and a question without a gap stays whole', () => {
  assert.deepEqual(T.gapParts('She found _____ while reading.'), ['She found ', ' while reading.']);
  assert.deepEqual(T.gapParts('What is the main idea?'), ['What is the main idea?', '']);
  assert.deepEqual(T.gapParts(null), ['', '']);
});

test('each of the 50 study songs has a cover, and every picture is in the repo', () => {
  const songs = JSON.parse(fs.readFileSync(path.join(root, 'data/suno_prompts/generated_songs.json'), 'utf8'));
  assert.equal(songs.length, 50);
  let pictures = 0;
  for (const s of songs) {
    const c = T.coverFor(s.id);
    if (c.picture) { pictures += 1; assert.ok(fs.existsSync(path.join(root, c.picture)), c.picture); }
    else assert.match(c.background, /^radial-gradient\(circle at 50% 100%,var\(--primary-\d+\) 12%.*\),var\(--primary-\d+\)$/);
  }
  assert.equal(pictures, 15);
});

test('arcs split a circle into equal parts', () => {
  const list = T.arcs(6, 126, 150, 5);
  assert.equal(list.length, 6);
  assert.match(list[0], /^M155\.50 24\.12A126 126 0 0 1 256/);
});

test('the page tells the record the place in the song, and the record moves the same song', () => {
  assert.match(html, /window\.ShirAmiramTurntable\.paint\(elapsed, playing\)/);
  assert.match(html, /window\.ShirAmiramPlayer = \{\s*loop: A\.LOOP_SEC/);
  for (const id of ['deck-scene', 'deck-touch', 'deck-play', 'deck-steps', 'quiz-art', 'karaoke-art', 'suno-crate', 'me-record']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
});

test('the picture above the question fits what is asked, also inside the placement test', () => {
  const q = { question: true, gap: true };
  assert.equal(T.artFor({ type: 'cloze', ...q }), 'cloze');
  assert.equal(T.artFor({ type: 'cloze', question: true, gap: false }), 'restatement', 'a sentence to rephrase has no gap to write in');
  assert.equal(T.artFor({ type: 'restatement', question: true, gap: false }), 'restatement');
  for (const mode of ['word_formation', 'grammar']) assert.equal(T.artFor({ type: 'new', mode, ...q }), 'cloze');
  for (const mode of ['lecture', 'continuation']) assert.equal(T.artFor({ type: 'new', mode, question: true }), '');
  assert.equal(T.artFor({ type: 'new', mode: 'writing', question: true, text: true }), 'writing');
  assert.equal(T.artFor({ type: 'reading', question: true }), '');
  assert.equal(T.artFor({ type: 'cloze' }), '', 'no picture while the questions load');
  assert.equal(T.artFor({ type: 'amirnet', plan: true }), 'plan');
  assert.equal(T.artFor({ type: 'amirnet', running: true, question: true, gap: true }), 'amirnet');
  for (const type of ['cloze', 'reading', 'new', 'amirnet']) assert.equal(T.artFor({ type, result: true }), 'done');
});

test('the edge of the record fills with the words of the text and says when its length is right', () => {
  const { min, max } = require('../src/exam_bank.js').WRITING;
  const count = (words) => T.lengthMarks(words, 30, min, max).reduce((n, s) => ({ ...n, [s]: (n[s] || 0) + 1 }), {});
  assert.deepEqual(count(0), { next: 15, aim: 15 });
  assert.deepEqual(count(min - 1), { now: 15, aim: 15 });
  assert.deepEqual(count(min), { right: 16, aim: 14 });
  assert.deepEqual(count(max), { right: 30 });
  assert.deepEqual(count(max + 1), { now: 30 });
});

test('the way to the placement test stands with the record, in the first screen', () => {
  const deck = html.slice(html.indexOf('<div id="deck" '), html.indexOf('<div class="home-top">'));
  assert.match(deck, /id="home-due-label"/);
  assert.match(deck, /id="home-practice"/);
  assert.equal(html.split('id="home-practice"').length, 2);
});

test('a word kept from the record waits in the one review pile, under the key the flashcards use', () => {
  const S = require('../src/srs_leitner.js');
  const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/imports/amiram_vocab_full.json'), 'utf8'));
  const js = fs.readFileSync(path.join(root, 'src/turntable.js'), 'utf8');
  assert.match(js, /cards\[S\.cardKey\(word, root\.AMIRAM_VOCAB_DATA\)\]/);
  assert.match(js, /player\(\)\.keep\(word\)/);
  assert.match(html, /keep: \(word\) => queueForReview\(word\)/);
  const known = vocab.find((w) => A.VOCAB.some((v) => v.word === w.word));
  if (known) assert.equal(S.cardKey(known.word, vocab), String(known.id));
});
