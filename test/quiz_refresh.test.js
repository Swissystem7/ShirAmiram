'use strict';
// A quiz in progress survives a page refresh. These tests run the quiz block of index.html itself on a
// small stand-in DOM: every load() is a fresh page, and only localStorage is carried from one to the next.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const SHELL = fs.readFileSync(path.join(ROOT, 'src/ui_shell.js'), 'utf8').replace(/\r\n/g, '\n');
const CONTENT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/imports/content_v2.json'), 'utf8'));
const A = require(path.join(ROOT, 'app.js'));
const EXAM = require(path.join(ROOT, 'src/exam_generator.js'));
const BANK = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exam/practice_bank.json'), 'utf8'));
const WORD_PRACTICE = require('../src/word_practice.js');
const VOCAB = WORD_PRACTICE.apply(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/imports/amiram_vocab_full.json'), 'utf8')));
const RESTATEMENTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/imports/amiram_restatements.json'), 'utf8'));
const KEY = 'shiramiram:rounds:v1';

function between(text, from, to) {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start);
  assert.ok(start > 0 && end > start, 'block found: ' + from);
  return text.slice(start, end);
}
const QUIZ_BLOCK = between(HTML, '    const EB = window.ShirAmiramExamBank;', '    function renderSongs() {');
const BANK_SRC = fs.readFileSync(path.join(ROOT, 'src/exam_bank.js'), 'utf8');
const ADOPT = HTML.match(/if \(EB\.adoptOldQuiz\(c\.questions\).*?renderQuiz\(\); \}/)[0];
const LANDING = between(SHELL, '  function initLanding() {', '  function initStartPractice() {');

class El {
  constructor() {
    this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {};
    this.names = new Set(); this.text = ''; this.disabled = false; this.parentElement = null;
    const names = this.names;
    this.classList = {
      add: (...c) => c.forEach((x) => names.add(x)),
      remove: (...c) => c.forEach((x) => names.delete(x)),
      contains: (c) => names.has(c),
      toggle: (c, on = !names.has(c)) => { if (on) names.add(c); else names.delete(c); return on; }
    };
  }
  set className(v) { this.names.clear(); v.split(/\s+/).filter(Boolean).forEach((c) => this.names.add(c)); }
  get className() { return [...this.names].join(' '); }
  set textContent(v) { this.children = []; this.text = String(v); }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(v) { this.textContent = v; }
  get innerHTML() { return this.textContent; }
  appendChild(c) { c.parentElement = this; this.children.push(c); return c; }
  addEventListener(type, fn) { this.on[type] = fn; }
  setAttribute(k, v) { this.attrs[k] = v; }
  focus() {}
  scrollIntoView() {}
  click() { if (this.disabled) return; const fn = this.on.click || this.onclick; if (fn) fn({ stopPropagation() {} }); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(sel) {
    const index = sel.match(/^\[data-q-index="(\d+)"\]$/);
    if (index) return this.all().filter((e) => e.dataset.qIndex === index[1]);
    assert.match(sel, /^\.[a-z-]+$/, 'selector known to the stand-in DOM');
    return this.all().filter((e) => e.names.has(sel.slice(1)));
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function storage(data = {}) {
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}

// The exam bank module of one page: it reads and writes that page's localStorage.
function examBank(localStorage) {
  const module = { exports: {} };
  new Function('module', 'localStorage', BANK_SRC)(module, localStorage);
  return module.exports;
}

function load(localStorage) {
  const ids = {};
  const $ = (id) => {
    if (!ids[id]) { ids[id] = new El(); new El().appendChild(ids[id]); }
    return ids[id];
  };
  const recorded = [];
  const summaries = [];
  const bank = examBank(localStorage);
  const window = {
    ShirAmiramExamBank: bank,
    ShirAmiramExam: EXAM,
    ShirAmiramWordPractice: WORD_PRACTICE,
    ShirAmiramExamUI: {
      stop() {}, pause() {}, handles: () => false, longOptions: () => false, glossary: () => null,
      summary: (_ctx, r) => summaries.push(r.results)
    },
    ShirAmiramRestatements: require(path.join(ROOT, 'src/restatement_simulator.js')),
    ShirAmiramSRS: { loadState: () => ({}), saveState() {}, tidyKeys: (s) => s },
    recordQuizAttempt: (id, right) => recorded.push([id, right])
  };
  const document = { createElement: () => new El() };
  const page = new Function('window', 'document', 'localStorage', 'A', '$', 'esc', 'DATA', `
    const ShirAmiramRestatements = window.ShirAmiramRestatements;
    let CONTENT = null, quizShownAt = Date.now(), vocabBuilt = false;
    let AMIRAM_VOCAB = DATA.vocab, AMIRAM_RESTATEMENTS = DATA.restatements, AMIRAM_READING_PASSAGES = [];
    ${QUIZ_BLOCK}
    function adopt(c) { ${ADOPT} }
    return {
      open() { window.ShirAmiramQuizTab('quiz'); },
      bank() { BANK = DATA.bank; refreshQuiz(examType === 'cloze' && quizMode !== 'full'); },
      content(c) { CONTENT = c; adopt(c); refreshQuiz(examType === 'cloze' && quizMode === 'full'); },
      pool: () => quizPool
    };
  `)(window, document, localStorage, A, $, String, { vocab: VOCAB, restatements: RESTATEMENTS, bank: BANK });
  const shown = () => $('quiz-container').children.find((d) => !d.names.has('hidden'));
  return {
    ...page, $, recorded, summaries,
    lands(hash) {
      let tab = hash.slice(1) || 'home';
      const root = { location: { hash }, ShirAmiramExamBank: bank, setTimeout: (fn) => fn() };
      new Function('root', 'goTab', LANDING + ' initLanding();')(root, (t) => { tab = t; });
      return tab;
    },
    answer(right) {
      const item = page.pool()[Number(shown().dataset.qIndex)];
      const good = item.source_sentence ? item.options.find((o) => o.is_correct).text : item.answer;
      shown().querySelectorAll('.quiz-opt').find((b) => (b.textContent === good) === right).click();
    },
    next() { $('quiz-next').click(); },
    state() {
      return {
        progress: $('quiz-progress').textContent,
        score: $('quiz-score').textContent + '/' + $('quiz-total').textContent,
        explanation: $('quiz-explanation').textContent,
        next: !$('quiz-next').names.has('hidden'),
        shown: shown() && shown().dataset.qIndex,
        questions: $('quiz-container').children.map((d) => [
          d.querySelectorAll('.font-bold')[0].textContent,
          d.querySelectorAll('.quiz-opt').map((b) => [b.textContent, b.names.has('is-right'), b.names.has('is-wrong'), b.disabled].join()),
          d.querySelector('.quiz-fb').text
        ])
      };
    },
    marked() { return $('quiz-container').querySelectorAll('.quiz-opt').filter((b) => b.names.has('selected')).length; }
  };
}

function open(store) { const page = load(store); page.bank(); page.content(CONTENT); page.open(); return page; }
function twoAnswers(page) { page.answer(true); page.next(); page.answer(false); }

test('a refresh in the middle of a quiz stays on the quiz, at the same question with the same marks', () => {
  const store = storage();
  const before = open(store);
  twoAnswers(before);
  assert.equal(before.recorded.length, 2);
  const after = open(store);
  assert.deepEqual(after.state(), before.state());
  assert.equal(after.state().score, '1/12');
  assert.equal(after.recorded.length, 0, 'the two attempts are not recorded again');
  assert.equal(after.lands('#quiz'), 'quiz');
  after.next();
  after.answer(true);
  assert.equal(after.recorded.length, 1, 'a new answer is recorded');
  assert.equal(open(store).state().progress, 'שאלה 3 מתוך 12');
});

test('a new visit, a reset or finished quiz still open on the home screen', () => {
  assert.equal(open(storage()).lands('#quiz'), 'home');

  const store = storage();
  const page = open(store);
  twoAnswers(page);
  assert.equal(open(store).lands(''), 'home', 'the address does not point at the quiz');
  page.$('quiz-reset').click();
  assert.equal(open(store).lands('#quiz'), 'home', 'after a reset');
  for (let i = 0; i < 12; i++) { page.answer(true); page.next(); }
  assert.deepEqual(page.summaries, [Array(12).fill(true)]);
  assert.equal(open(store).lands('#quiz'), 'home', 'after the summary');
});

test('looking at another exercise does not lose the round in progress', () => {
  const store = storage();
  const page = open(store);
  twoAnswers(page);
  const before = page.state();
  page.$('exam-type-restatement').click();
  assert.equal(page.marked(), 0);
  assert.deepEqual(open(store).state(), before, 'a refresh returns to the round that was started');
  page.$('exam-type-cloze').click();
  assert.deepEqual(page.state(), before);
});

test('an answer to a stand-in question never lands on another question once the content loads', () => {
  const store = storage();
  const page = load(store);
  page.open();
  page.$('quiz-mode-full').click();
  assert.equal(page.state().progress, 'שאלה 1 מתוך 4');
  twoAnswers(page);
  page.content(CONTENT);
  assert.equal(page.marked(), 2, 'the content does not redraw a quiz that was answered');
  const after = open(store);
  after.$('quiz-mode-full').click();
  assert.equal(after.marked(), 0);
  assert.equal(after.state().score, '0/50');
});

test('on a slow network a saved quiz comes back with its own questions, not the stand-in ones', () => {
  const store = storage();
  const before = open(store);
  before.$('quiz-mode-full').click();
  twoAnswers(before);
  const after = load(store);
  after.open();
  assert.deepEqual(after.state(), before.state(), 'also when the content file never loads');
  after.content(CONTENT);
  assert.deepEqual(after.state(), before.state());
  after.next();
  after.answer(true);
  assert.equal(open(store).state().score, '2/50');
});

test('a full quiz comes back as a full quiz', () => {
  const store = storage();
  const before = open(store);
  before.$('quiz-mode-full').click();
  twoAnswers(before);
  const after = open(store);
  assert.deepEqual(after.state(), before.state());
  assert.equal(after.state().score, '1/50');
  assert.equal(after.$('quiz-mode-full').attrs['aria-pressed'], 'true');
  assert.equal(after.$('quiz-mode-quick').attrs['aria-pressed'], 'false');
});

test('a quick quiz and a full quiz do not erase each other', () => {
  const store = storage();
  const page = open(store);
  page.$('quiz-mode-full').click();
  twoAnswers(page);
  const full = page.state();
  page.$('quiz-mode-quick').click();
  page.answer(true);
  const quick = page.state();
  page.$('quiz-mode-full').click();
  assert.deepEqual(page.state(), full);
  page.$('quiz-mode-quick').click();
  assert.deepEqual(page.state(), quick);
  page.$('quiz-reset').click();
  page.$('quiz-mode-full').click();
  assert.deepEqual(page.state(), full, 'a reset clears only the quiz on screen');
});

test('a broken or blocked saved round starts a clean quiz without an error', () => {
  const at = Date.now();
  const values = [
    '{', 'null', '[]', '"x"', '7',
    JSON.stringify({ 'cloze:quick': 5 }),
    JSON.stringify({ 'cloze:quick': { at, data: {} } }),
    JSON.stringify({ 'cloze:quick': { at, data: { items: 'abc', given: [] } } }),
    JSON.stringify({ 'cloze:quick': { at: at - 25 * 3600000, data: { items: [], given: [], at: 0 } } })
  ];
  for (const value of values) {
    const page = open(storage({ [KEY]: value }));
    assert.equal(page.marked(), 0, value);
    assert.equal(page.state().progress, 'שאלה 1 מתוך 12', value);
    page.answer(true);
    assert.equal(page.$('quiz-score').textContent, '1', value);
  }
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const page = open(blocked);
  twoAnswers(page);
  assert.equal(page.state().score, '1/12');
  assert.equal(page.lands('#quiz'), 'home');
});

test('a quiz saved by the previous page goes on here, once, with its answers', () => {
  const texts = (n) => CONTENT.questions.slice(0, n).map((q) => q.question);
  const wrong = (q) => q.options.findIndex((o) => o !== q.answer);
  const right = (q) => q.options.indexOf(q.answer);
  const mark = (i, ok) => ({ opt: (ok ? right : wrong)(CONTENT.questions[i]), right: ok, fb: 'x', explanation: 'y', ms: 900 });
  const old = (o) => storage({ 'shiramiram-quiz-session-v1': JSON.stringify({ v: 2, ...o }) });
  const quick = { questions: texts(10), index: 2, answers: { 0: mark(0, true), 1: mark(1, false) } };
  const full = { questions: texts(50), index: 0, answers: { 0: mark(0, true) } };

  const store = old({ active: 'quick', quick, full });
  const page = open(store);
  assert.equal(page.state().progress, 'שאלה 3 מתוך 10');
  assert.equal(page.state().score, '1/10');
  assert.equal(page.marked(), 2);
  assert.equal(page.recorded.length, 0);
  assert.deepEqual(Object.keys(store.data), [KEY], 'one saved copy');
  page.answer(true);
  assert.equal(open(store).state().score, '2/10');

  assert.equal(open(old({ active: 'full', quick, full })).state().score, '1/50');
  // The quiz screen was already open when the content arrived.
  const early = load(old({ quick }));
  early.bank();
  early.open();
  early.content(CONTENT);
  assert.equal(early.state().progress, 'שאלה 3 מתוך 10');

  // A question whose text changed since then is left out; the rest goes on.
  const reworded = open(old({ quick: { ...quick, questions: ['An older wording _____.', ...texts(10).slice(1)] } }));
  assert.equal(reworded.state().progress, 'שאלה 2 מתוך 9');
  assert.equal(reworded.state().score, '0/9');
  assert.equal(reworded.marked(), 1);

  for (const o of [
    { active: 'quick' }, { quick: { questions: 'abc', answers: 5 } },
    { quick: { questions: ['no such question'], index: 0, answers: { 0: mark(0, true) } } },
    { quick: { questions: texts(1), index: 0, answers: { 0: mark(0, true) } } }
  ]) assert.equal(open(old(o)).state().progress, 'שאלה 1 מתוך 12', JSON.stringify(o));
});
