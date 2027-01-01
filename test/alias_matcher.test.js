// Contract tests for the deterministic Alias matcher (src/alias.js),
// driven by the real data file. These lock the behaviors the brief names:
// normalization, whole-word boundaries, data-file inflections/synonyms,
// and honest behavior when nothing matches. Aviran's test/alias.test.js
// covers the module's internals; this file covers the data contract.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const A = require(path.join(ROOT, 'src/alias.js'));
const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/alias-words.json'), 'utf8'));

const peers = A.glossPeers(rows);
const variantsOf = (word) => [...new Set(rows.filter((r) => r.word === word).flatMap((r) => r.variants))];
const family = (word) => A.familyFor(word, variantsOf(word), peers);
const allFamilies = () => {
  const m = new Map();
  for (const w of new Set(rows.map((r) => r.word))) m.set(w, family(w));
  return m;
};

test('matcher: normalization forgives case, punctuation and stray whitespace', () => {
  assert.strictEqual(A.normalize('  Peace,\t WORLD!!\n'), 'peace world');
  assert.strictEqual(A.normalize('DON’T  STOP'), 'don t stop');
  assert.strictEqual(A.matchInText('We want... PEACE!!!  now', family('peace')), 'peace');
});

test('matcher: whole-word boundaries — the base form never matches inside a longer word', () => {
  const baseOnly = (w) => A.familyFor(w, [], null);
  assert.strictEqual(A.matchInText('a peaceful morning', baseOnly('peace')), null, 'peace must not catch peaceful');
  assert.strictEqual(A.matchInText('he is working hard', baseOnly('king')), null, 'king must not catch working');
  assert.strictEqual(A.matchInText('coffee first', baseOnly('off')), null, 'off must not catch coffee');
  assert.strictEqual(A.matchInText('a songbird sings', baseOnly('song')), null, 'song must not catch songbird');
  // Positive controls: real forms of the same word do match.
  assert.strictEqual(A.matchInText('her eyes are bright', baseOnly('eye')), 'eyes');
  assert.strictEqual(A.matchInText('world peace now', baseOnly('peace')), 'peace');
});

test('matcher: data-file synonyms and inflections are recognized for their own word', () => {
  assert.strictEqual(A.matchInText('a long voyage at sea', family('journey')), 'voyage');
  assert.strictEqual(A.matchInText('they fought bravely', family('fight')), 'fought');
  assert.strictEqual(A.matchInText('we reached the summit at dawn', family('mountain')), 'summit');
  assert.strictEqual(A.matchInText('she spoke softly', family('speak')), 'spoke');
  // And a synonym of one word does not leak into another word's family.
  assert.strictEqual(A.matchInText('a long voyage at sea', family('dream')), null);
});

test('matcher: every data row recognizes its own word and every listed variant', () => {
  for (const r of rows) {
    const fam = family(r.word);
    assert.ok(A.matchInText('the word is ' + r.word + ' today', fam), 'own word not recognized: ' + r.word);
    for (const v of r.variants) {
      assert.ok(A.matchInText('say ' + v + ' now', fam), 'variant not recognized: ' + r.word + ' -> ' + v);
    }
  }
});

test('matcher: no match is honest — empty candidates, null match, never a forced guess', () => {
  const fams = allFamilies();
  assert.deepStrictEqual(A.candidatesIn('the recipe needs two cups of flour and a hot oven', fams), []);
  assert.strictEqual(A.matchInText('completely unrelated words here', family('peace')), null);
  // A transcript carrying exactly one pool signal yields exactly that word.
  const cands = A.candidatesIn('a long voyage at sea', fams);
  assert.deepStrictEqual(cands.map((c) => c.word), ['journey']);
});

test('matcher: a word that is another word’s synonym still resolves as itself first', () => {
  // "faith" is listed as a variant of "believe" in the data, and is itself
  // a pool word. The game always checks the target card's family, so this
  // ambiguity can never solve the wrong card; pool-wide, the exact word
  // must at least be among the candidates, matched by its own form.
  const cands = A.candidatesIn('faith', allFamilies());
  const faith = cands.find((c) => c.word === 'faith');
  assert.ok(faith, 'faith must be a candidate for the transcript "faith"');
  assert.strictEqual(faith.matched, 'faith');
  assert.strictEqual(A.matchInText('faith', family('faith')), 'faith');
});
