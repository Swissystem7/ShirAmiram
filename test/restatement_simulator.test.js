// ShirAmiram — Unit Tests for Amiram Restatement Simulator Engine
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Restatements = require('../src/restatement_simulator.js');
const root = path.join(__dirname, '..');
const jsonPath = path.join(root, 'data/imports/amiram_restatements.json');
const items = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

test('1. amiram_restatements.json contains 42 questions with 14 in each level A, B, and C', () => {
  assert.equal(items.length, 42);
  const countA = items.filter(i => i.difficulty === 'A_foundational').length;
  const countB = items.filter(i => i.difficulty === 'B_intermediate').length;
  const countC = items.filter(i => i.difficulty === 'C_advanced').length;
  assert.equal(countA, 14);
  assert.equal(countB, 14);
  assert.equal(countC, 14);
});

test('2. Every question has source sentence, Hebrew explanation, grammar target, and 4 options', () => {
  items.forEach((item, idx) => {
    assert.ok(item.source_sentence && item.source_sentence.trim().length > 10, `Item ${idx} missing source sentence`);
    assert.ok(item.explanation_he && item.explanation_he.trim().length > 10, `Item ${idx} missing explanation`);
    assert.ok(/[\u0590-\u05FF]/.test(item.explanation_he), `Item ${idx} explanation must be in Hebrew`);
    assert.ok(item.grammar_target, `Item ${idx} missing grammar target`);
    assert.equal(item.options.length, 4, `Item ${idx} must have exactly 4 options`);

    const correctCount = item.options.filter(o => o.is_correct).length;
    assert.equal(correctCount, 1, `Item ${idx} must have exactly 1 correct option`);

    const distractors = item.options.filter(o => !o.is_correct);
    distractors.forEach(d => {
      assert.ok(d.error_type, `Distractor in item ${idx} must have error_type`);
    });
  });
});

test('3. createSession filters accurately by level and mixed_15 mode', () => {
  const sessionA = Restatements.createSession(items, { mode: 'A' });
  assert.equal(sessionA.length, 14);
  assert.ok(sessionA.every(q => q.difficulty === 'A_foundational'));

  const sessionB = Restatements.createSession(items, { mode: 'B' });
  assert.equal(sessionB.length, 14);
  assert.ok(sessionB.every(q => q.difficulty === 'B_intermediate'));

  const sessionC = Restatements.createSession(items, { mode: 'C' });
  assert.equal(sessionC.length, 14);
  assert.ok(sessionC.every(q => q.difficulty === 'C_advanced'));

  const sessionMixed = Restatements.createSession(items, { mode: 'mixed_15' });
  assert.equal(sessionMixed.length, 15);
  const mixA = sessionMixed.filter(q => q.difficulty === 'A_foundational').length;
  const mixB = sessionMixed.filter(q => q.difficulty === 'B_intermediate').length;
  const mixC = sessionMixed.filter(q => q.difficulty === 'C_advanced').length;
  assert.equal(mixA, 5);
  assert.equal(mixB, 5);
  assert.equal(mixC, 5);
});

test('4. evaluateAnswer accurately identifies correct choice and distractor error type', () => {
  const item = items[0];
  const correctIdx = item.options.findIndex(o => o.is_correct);
  const wrongIdx = item.options.findIndex(o => !o.is_correct);

  const evalCorrect = Restatements.evaluateAnswer(item, correctIdx);
  assert.equal(evalCorrect.isCorrect, true);
  assert.equal(evalCorrect.error_type, null);
  assert.ok(evalCorrect.grammarCategory.length > 0);

  const evalWrong = Restatements.evaluateAnswer(item, wrongIdx);
  assert.equal(evalWrong.isCorrect, false);
  assert.ok(evalWrong.error_type != null);
  assert.equal(evalWrong.correctIndex, correctIdx);
});

test('5. getGrammarCategories surfaces distinct Hebrew category names', () => {
  const cats = Restatements.getGrammarCategories(items);
  assert.ok(cats.length >= 10);
  cats.forEach(c => {
    assert.ok(c.key);
    assert.ok(/[\u0590-\u05FF]/.test(c.name));
  });
});

test('createSession shuffles a copy of the options so the right answer is not always first', () => {
  const firsts = new Set();
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const session = Restatements.createSession(items, { mode: 'A', random });
  session.forEach(q => {
    assert.equal(q.options.length, 4);
    assert.equal(q.options.filter(o => o.is_correct).length, 1);
    const idx = q.options.findIndex(o => o.is_correct);
    firsts.add(idx);
    assert.equal(Restatements.evaluateAnswer(q, idx).isCorrect, true);
  });
  assert.ok(firsts.size >= 3, 'right answer should land in several positions');
  assert.ok(items.every(q => q.options[0].is_correct), 'bank itself is not mutated');
  const kept = Restatements.createSession(items, { mode: 'A', shuffleOptions: false });
  assert.ok(kept.every(q => q.options[0].is_correct));
});

test('question ids are unique and every grammar target has a Hebrew category name', () => {
  const ids = items.map(i => i.id);
  assert.equal(new Set(ids).size, ids.length);
  const keys = new Set(Restatements.getGrammarCategories(items).map(c => c.key));
  items.forEach(i => assert.ok(keys.has(i.grammar_target), `Unknown grammar target ${i.grammar_target}`));
  const cats = Restatements.getGrammarCategories(items);
  cats.forEach(c => assert.ok(/[\u0590-\u05FF]/.test(c.name), `No Hebrew name for ${c.key}`));
});

test('errorTypeLabel gives a Hebrew label for every distractor error type, never the raw code', () => {
  items.forEach(i => i.options.filter(o => !o.is_correct).forEach(o => {
    const label = Restatements.errorTypeLabel(o.error_type);
    assert.ok(/[\u0590-\u05FF]/.test(label), `No Hebrew label for ${o.error_type}`);
    assert.ok(!/[a-z_]/.test(label), `Raw code leaked for ${o.error_type}`);
  }));
  assert.equal(Restatements.errorTypeLabel('reversed_meaning'), 'היפוך המשמעות');
  assert.equal(Restatements.errorTypeLabel(null), 'עיוות משמעות');
});

test('quiz answer buttons pick their own text direction so English options keep the period at the end', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /btn\.className = 'quiz-opt';\s*btn\.dir = 'auto';/);
  assert.doesNotMatch(html, /'❌ לא נכון\. \(' \+ \(res\.error_type/);
});
