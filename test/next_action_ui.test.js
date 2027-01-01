'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const NA = require('../src/next_action_ui.js');
const P = require('../src/progress_tracker.js');

const TODAY = '2026-12-21';
const st = (o) => Object.assign(P.emptyState(), o);

test('a new learner starts with the placement test', () => {
  assert.deepEqual(NA.nextAction(P.emptyState(), TODAY), { tab: 'quiz', sub: 'quiz-mode-quick', title: 'מבחן רמה', why: NA.STEPS.start[3] });
  assert.equal(NA.nextAction(null, TODAY).tab, 'quiz');
});

test('many mistakes lead to a flashcard review', () => {
  const a = NA.nextAction(st({ answered: 10, correct: 4, days: { [TODAY]: 10 } }), TODAY);
  assert.equal(a.tab, 'flashcards');
  assert.match(a.why, /טעויות/);
  // fewer than 5 answers is too little to judge
  assert.notEqual(NA.nextAction(st({ answered: 4, correct: 0, days: { [TODAY]: 4 } }), TODAY).tab, 'flashcards');
});

test('a run of correct answers or high accuracy opens a reading passage', () => {
  assert.deepEqual(NA.nextAction(st({ answered: 6, correct: 6, run: 5 }), TODAY).sub, 'exam-type-reading');
  assert.equal(NA.nextAction(st({ answered: 20, correct: 16, run: 0, days: { [TODAY]: 1 } }), TODAY).title, 'קטע קריאה');
});

test('no practice today suggests a short daily quiz, otherwise a word game', () => {
  assert.equal(NA.nextAction(st({ answered: 6, correct: 4, run: 1, days: { '2026-12-20': 6 } }), TODAY).title, 'תרגול יומי קצר');
  assert.equal(NA.nextAction(st({ answered: 6, correct: 4, run: 1, days: { [TODAY]: 6 } }), TODAY).tab, 'alias');
});

test('every step opens a screen that exists, with a keyboard button and a sub-mode that exists', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const [tab, sub] of Object.values(NA.STEPS)) {
    assert.ok(html.includes('data-tab="' + tab + '"'), tab);
    if (sub) assert.ok(html.includes('id="' + sub + '"'), sub);
  }
  assert.ok(html.includes('src="src/next_action_ui.js"'));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').includes("'./src/next_action_ui.js'"));
});

test('after an answer the card appears at the end of the visible screen and its button opens the step', async () => {
  const els = {};
  function node(tag) {
    const n = { tag, children: [], attrs: {}, style: {}, className: '', textContent: '', clicked: 0,
      setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { for (const x of c) { if (x.parent) x.parent.children = x.parent.children.filter((y) => y !== x); x.parent = this; this.children.push(x); if (x.id) els[x.id] = x; } },
      click() { this.clicked += 1; } };
    return n;
  }
  const section = node('section');
  const tabBtn = node('button');
  const doc = {
    readyState: 'complete', currentScript: null,
    createElement: node, getElementById: (id) => els[id] || null,
    querySelector: (sel) => (sel === '.tab-content:not(.hidden)' ? section : sel === '[data-tab="quiz"]' ? tabBtn : null),
    addEventListener() {},
  };
  let answered = 0;
  const store = {};
  const sandbox = { console, document: doc, setTimeout: (fn) => fn(),
    ShirAmiramProgress: Object.assign({}, P, { load: () => P.load({ getItem: (k) => store[k] || null }) }),
    ShirAmiramProgressUI: { onAnswer() { answered += 1; }, onReview() {} } };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'next_action_ui.js'), 'utf8'), sandbox);
  const card = els['next-action'];
  assert.ok(card, 'card shown at start');
  assert.equal(card.attrs['aria-live'], 'polite');
  assert.equal(card.children[0].textContent, 'הצעד הבא: מבחן רמה');
  sandbox.ShirAmiramProgressUI.onAnswer(true);
  assert.equal(answered, 1, 'the original handler still runs');
  assert.equal(section.children.filter((c) => c.id === 'next-action').length, 1, 'one card, not one per answer');
  const btn = card.children[2];
  assert.equal(btn.type, 'button');
  btn.onclick();
  assert.equal(tabBtn.clicked, 1);
});
