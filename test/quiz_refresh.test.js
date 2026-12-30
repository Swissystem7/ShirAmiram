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
const KEY = 'shiramiram-quiz-session-v1';

function between(text, from, to) {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start);
  assert.ok(start > 0 && end > start, 'block found: ' + from);
  return text.slice(start, end);
}
const QUIZ_BLOCK = between(HTML, "    let examType = 'cloze';", '    function renderSongs() {');
const CONTENT_FAILED = HTML.match(/const contentFailed = .*\n/)[0];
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

function load(localStorage) {
  const ids = {};
  const $ = (id) => {
    if (!ids[id]) { ids[id] = new El(); new El().appendChild(ids[id]); }
    return ids[id];
  };
  const recorded = [];
  const window = { ShirAmiramNav: {}, recordQuizAttempt: (id, right) => recorded.push([id, right]) };
  const document = { createElement: () => new El() };
  const page = new Function('window', 'document', 'localStorage', 'A', '$', 'esc', `
    let CONTENT = null, quizShownAt = Date.now(), vocabBuilt = false;
    let AMIRAM_VOCAB = [], AMIRAM_RESTATEMENTS = [], AMIRAM_READING_PASSAGES = [];
    ${QUIZ_BLOCK}
    ${CONTENT_FAILED}
    return { content(c) { CONTENT = c; renderQuiz(); }, contentFailed };
  `)(window, document, localStorage, A, $, String);
  const shown = () => $('quiz-container').children.find((d) => !d.names.has('hidden'));
  return {
    ...page, $, recorded,
    lands(hash) {
      let tab = hash.slice(1) || 'home';
      const root = { location: { hash }, ShirAmiramNav: window.ShirAmiramNav, setTimeout: (fn) => fn() };
      new Function('root', 'goTab', LANDING + ' initLanding();')(root, (t) => { tab = t; });
      return tab;
    },
    answer(right) {
      const text = shown().querySelectorAll('.font-bold')[0].textContent;
      const q = CONTENT.questions.find((x) => x.question === text) || A.QUIZ.map((x) => ({ question: x.q, answer: x.a })).find((x) => x.question === text);
      shown().querySelectorAll('.quiz-opt').find((b) => (b.textContent === q.answer) === right).click();
    },
    next() { $('quiz-next').click(); },
    state() {
      return {
        progress: $('quiz-progress').textContent,
        score: $('quiz-score').textContent + '/' + $('quiz-total').textContent,
        explanation: $('quiz-explanation').textContent,
        shown: shown() && shown().dataset.qIndex,
        questions: $('quiz-container').children.map((d) => [
          d.querySelectorAll('.font-bold')[0].textContent,
          d.querySelectorAll('.quiz-opt').map((b) => [b.textContent, b.names.has('is-right'), b.names.has('is-wrong'), b.disabled].join()),
          d.querySelector('.quiz-fb').textContent
        ])
      };
    },
    marked() { return $('quiz-container').querySelectorAll('.quiz-opt').filter((b) => b.names.has('selected')).length; }
  };
}

function open(store) { const page = load(store); page.content(CONTENT); return page; }
function twoAnswers(page) { page.answer(true); page.next(); page.answer(false); }

test('a refresh in the middle of a quiz stays on the quiz, at the same question with the same marks', () => {
  const store = storage();
  const before = open(store);
  twoAnswers(before);
  const after = open(store);
  assert.deepEqual(after.state(), before.state());
  assert.equal(after.state().score, '1/10');
  assert.equal(after.recorded.length, 0, 'the two attempts are not recorded again');
  assert.equal(after.lands('#quiz'), 'quiz');
});

test('a new visit, a reset or finished quiz, and another exercise still open on the home screen', () => {
  assert.equal(open(storage()).lands('#quiz'), 'home');

  const store = storage();
  const page = open(store);
  twoAnswers(page);
  assert.equal(open(store).lands(''), 'home', 'the address does not point at the quiz');
  page.$('exam-type-restatement').click();
  assert.equal(open(store).lands('#quiz'), 'home', 'the refresh was in another exercise');
  page.$('exam-type-cloze').click();
  assert.equal(open(store).lands('#quiz'), 'quiz', 'back in the quiz that was started');
  page.$('quiz-reset').click();
  assert.equal(open(store).lands('#quiz'), 'home', 'after a reset');
  for (let i = 0; i < 10; i++) { page.answer(true); page.next(); }
  assert.equal(page.state().score, '10/10');
  assert.equal(open(store).lands('#quiz'), 'home', 'after the last question');
});

test('an answer to a stand-in question never lands on another question once the content loads', () => {
  const store = storage();
  const page = load(store);
  twoAnswers(page);
  assert.equal(page.marked(), 2);
  page.content(CONTENT);
  assert.equal(page.marked(), 0);
  assert.equal(page.state().progress, 'שאלה 1 מתוך 10');
  const after = open(store);
  assert.equal(after.marked(), 0);
  assert.equal(after.state().score, '0/10');
});

test('on a slow network a saved quiz waits for its own questions, and comes back', () => {
  const store = storage();
  const before = open(store);
  twoAnswers(before);
  const after = load(store);
  assert.equal(after.$('quiz-container').children.length, 0, 'no stand-in question to answer');
  after.content(CONTENT);
  assert.deepEqual(after.state(), before.state());
});

test('without the content file the stand-in questions show, and the saved quiz is kept', () => {
  const store = storage();
  const before = open(store);
  twoAnswers(before);
  const offline = load(store);
  offline.contentFailed();
  assert.equal(offline.state().progress, 'שאלה 1 מתוך 4');
  offline.answer(true);
  assert.deepEqual(open(store).state(), before.state());

  const slow = load(storage());
  slow.answer(true);
  slow.contentFailed();
  assert.equal(slow.marked(), 1, 'a late failure does not restart the quiz on screen');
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
  assert.deepEqual(open(store).state(), quick);
  page.$('quiz-reset').click();
  page.$('quiz-mode-full').click();
  assert.deepEqual(page.state(), full, 'a reset clears only the quiz on screen');
});

test('an old, broken or blocked saved session starts a clean quiz without an error', () => {
  const session = { questions: ['no such question'], index: 0, answers: { 0: { right: true } } };
  const values = [
    '{', 'null', '[]', '"x"', '7',
    JSON.stringify({ v: 1, mode: 'quick', ids: [1, 2, 3, 4], index: 1, score: 1, answers: { 0: { opt: 1, right: true, fb: 'x' } } }),
    JSON.stringify({ v: 2, active: 'quick' }),
    JSON.stringify({ v: 2, active: 'full', full: { questions: 'abc', answers: 5 } }),
    JSON.stringify({ v: 2, active: 'quick', quick: { questions: [CONTENT.questions[0].question], answers: null } }),
    JSON.stringify({ v: 2, active: 'quick', quick: session })
  ];
  for (const value of values) {
    const page = open(storage({ [KEY]: value }));
    assert.equal(page.marked(), 0, value);
    assert.match(page.state().progress, /^שאלה 1 מתוך (10|50)$/, value);
    page.answer(true);
    assert.equal(page.$('quiz-score').textContent, '1', value);
  }
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const page = open(blocked);
  twoAnswers(page);
  assert.equal(page.state().score, '1/10');
  assert.equal(page.lands('#quiz'), 'home');
});
