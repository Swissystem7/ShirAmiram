'use strict';
// Amiram dictionary coverage — the owners standing rule (2027-01-01):
// every word in the reference dictionary must exist in the app.
// Reference: the state preparation course dictionary (Campus IL / NITE),
// snapshotted in data/amiram-source-words.json — see docs/AMIRAM-SOURCE.md
// for provenance (NITE publishes no official list; this is the most
// authoritative published source). This test FAILS while any source word
// is missing from the app's pools, and its failure message prints the
// exact missing words, so the gap can never be forgotten. Content rounds
// close it batch by batch; do not weaken this test to make it pass.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

function appWordPool() {
  const pool = new Set();
  for (const row of readJson('data/alias-words.json')) pool.add(String(row.word).toLowerCase());
  for (const e of readJson('data/imports/amiram_vocab_full.json')) pool.add(String(e.word).toLowerCase());
  const cluesSrc = fs.readFileSync(path.join(ROOT, 'src/alias_clues_data.js'), 'utf8');
  const clues = JSON.parse(cluesSrc.match(/var data = (\{.*\});/s)[1]);
  for (const v of Object.values(clues)) pool.add(String(v.word).toLowerCase());
  return pool;
}

test('reference snapshot is intact: 2654 unique sorted headwords', () => {
  const snap = readJson('data/amiram-source-words.json');
  assert.equal(snap.words.length, 2654);
  assert.equal(new Set(snap.words).size, 2654);
  assert.deepEqual(snap.words, [...snap.words].sort());
});

test('every dictionary word exists in the app pools (missing words printed)', () => {
  const snap = readJson('data/amiram-source-words.json');
  const pool = appWordPool();
  const missing = snap.words.filter((w) => !pool.has(w));
  assert.equal(missing.length, 0,
    `AMIRAM COVERAGE GAP: ${missing.length} of ${snap.words.length} dictionary words are missing from the app (app pool: ${pool.size} unique words). Missing words:\n${missing.join(', ')}`);
});
