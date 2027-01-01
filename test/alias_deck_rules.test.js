// The deck-write rules that must never blur together:
//  - The three games (fill-line, race, duel) write markLearning on a miss
//    and NOTHING on a correct answer. They never call markKnown.
//  - Stage 0 (the swipe deck itself, not a game) writes BOTH marks, by the
//    deck's own rules. That distinction lives in src/deck.js + the pages'
//    wiring, and in src/alias.js stage0Swipe/stageMiss when it lands.
//  - Scores are session-only: the game pages persist nothing but the deck
//    state, through deck.js alone.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const Deck = require(path.join(ROOT, 'src/deck.js'));
const NOW = 1700000000000;

test('deck marks: markLearning increments the not-yet count, markKnown stamps known', () => {
  // The marks mutate the state in place and return the previous entry.
  const st = Deck.emptyState();
  assert.strictEqual(Deck.markLearning(st, 7, NOW), null);
  assert.deepStrictEqual(st[7], { s: 'learning', left: 1, at: NOW });
  Deck.markLearning(st, 7, NOW + 1);
  assert.strictEqual(st[7].left, 2);
  const prev = Deck.markKnown(st, 7, NOW + 2);
  assert.deepStrictEqual(prev, { s: 'learning', left: 2, at: NOW + 1 });
  assert.strictEqual(st[7].s, 'known');
  assert.strictEqual(st[7].at, NOW + 2);
});

test('game pages: markLearning is wired, markKnown is never called', () => {
  for (const page of ['game-fill-line.html', 'game-race.html', 'game-duel.html']) {
    const src = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.ok(src.includes('markLearning'), page + ' does not write markLearning on a miss');
    assert.ok(!src.includes('markKnown'), page + ' must never call markKnown — that is stage 0 / the deck only');
  }
});

test('game pages: the only storage writes are the deck state, via deck.js', () => {
  for (const page of ['game-fill-line.html', 'game-race.html', 'game-duel.html']) {
    const src = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const storageLines = src.split('\n').filter((l) => l.includes('localStorage'));
    assert.ok(storageLines.length > 0, page + ' should load/save the deck state');
    for (const line of storageLines) {
      assert.ok(/loadState|saveState/.test(line), page + ' touches storage outside deck.js: ' + line.trim());
    }
    assert.ok(!/localStorage\.setItem/.test(src), page + ' writes storage directly — scores must stay session-only');
  }
});
