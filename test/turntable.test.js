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

/** The lyric lines of index.html the way src/turntable.js reads them from the page. */
function lyricsFromPage() {
  return [...html.matchAll(/<p class="lyric-line[^"]*"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]
    .split(/(<button[^>]*class="vocab-badge"[^>]*>[^<]*<\/button>|<br>)/)
    .map((part) => ({ t: part.replace(/<[^>]*>/g, ''), w: /vocab-badge/.test(part) })));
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
