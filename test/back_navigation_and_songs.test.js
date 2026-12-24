'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const homeJs = fs.readFileSync(path.join(root, 'src', 'home_screen.js'), 'utf8');
const content = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'imports', 'content_v2.json'), 'utf8'),
);

test('flashcards screen has a visible 44px+ back button wired to goBack("practice")', () => {
  const fcSection = html.slice(
    html.indexOf('<section id="flashcards"'),
    html.indexOf('<!-- Amiram Analytics Dashboard Tab -->'),
  );
  const btn = fcSection.match(/<button[^>]*id="flashcards-back"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(btn, 'flashcards screen has #flashcards-back');
  assert.match(btn[0], /class="[^"]*\bscreen-back-btn\b/);
  assert.match(btn[0], /חזרה/);
  const shirCss = fs.readFileSync(path.join(root, 'css', 'shir.css'), 'utf8');
  assert.match(shirCss, /\.screen-back-btn\s*\{[^}]*min-height:\s*44px/);
  assert.match(homeJs, /\$\("flashcards-back"\)[\s\S]*?goBack\("practice"\)/);
});

test('song screen has a visible 44px+ back button wired to goBack("home") and a link to all songs', () => {
  const songSection = html.slice(
    html.indexOf('<section id="song"'),
    html.indexOf('<!-- Vocabulary Tab -->'),
  );
  const backBtn = songSection.match(/<button[^>]*id="player-back"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(backBtn, 'song screen has #player-back');
  assert.match(backBtn[0], /min-height:44px/);
  assert.match(backBtn[0], /חזרה/);
  assert.match(homeJs, /if \(back\)[\s\S]*?goBack\("home"\)/);

  const songsBtn = songSection.match(/<button[^>]*id="player-songs"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(songsBtn, 'song screen has #player-songs');
  assert.match(songsBtn[0], /min-height:44px/);
  assert.match(homeJs, /if \(allSongs\)[\s\S]*?goTab\("songs"\)/);
});

test('browser back/forward history sync works for flashcards and song screens without pushing on popstate', () => {
  // Extract the navigation block from index.html and run it against a mock history & DOM.
  const start = html.indexOf('let vocabBuilt = false;');
  const end = html.indexOf("document.querySelectorAll('.tab-btn[data-tab]').forEach((btn)");
  assert.ok(start > 0 && end > start, 'navigation block found in index.html');
  const navCode = html.slice(start, end);

  const tabIds = ['home', 'song', 'songs', 'vocab', 'practice', 'quiz', 'flashcards', 'dashboard'];
  const sections = {};
  for (const id of tabIds) {
    const classes = new Set(['tab-content']);
    if (id !== 'home') classes.add('hidden');
    sections[id] = {
      id,
      classList: {
        contains: (c) => classes.has(c),
        toggle: (c, force) => { if (force) classes.add(c); else classes.delete(c); },
      },
      attrs: {},
      style: {},
      hasAttribute: (k) => k in sections[id].attrs,
      setAttribute: (k, v) => { sections[id].attrs[k] = v; },
      focus: () => {},
    };
  }
  const tabBtns = tabIds.map((id) => ({
    dataset: { tab: id },
    pressed: id === 'home' ? 'true' : 'false',
    setAttribute(k, v) { if (k === 'aria-pressed') this.pressed = v; },
  }));

  const stack = [{ state: null, hash: '' }];
  let cursor = 0;
  let pushCount = 0;
  let popHandler = null;
  const location = {
    get hash() { return stack[cursor].hash; },
  };
  const windowObj = {
    history: {
      replaceState(state, _title, url) {
        stack[cursor] = { state, hash: url || stack[cursor].hash };
      },
      pushState(state, _title, url) {
        pushCount += 1;
        stack.splice(cursor + 1);
        stack.push({ state, hash: url || '' });
        cursor = stack.length - 1;
      },
      back() {
        assert.ok(cursor > 0, 'history.back() must only be called when depth > 0');
        cursor -= 1;
        popHandler({ state: stack[cursor].state });
      },
    },
    addEventListener(ev, fn) { if (ev === 'popstate') popHandler = fn; },
  };

  const sandbox = {
    $: (id) => sections[id] || null,
    document: {
      activeElement: null,
      querySelectorAll(sel) {
        if (sel === '.tab-content') return Object.values(sections);
        if (sel === '.tab-btn[data-tab]') return tabBtns;
        return [];
      },
    },
    window: windowObj,
    history: windowObj.history,
    location,
    renderVocab: () => {},
    quizShownAt: 0,
  };
  vm.runInNewContext(navCode, sandbox);
  const nav = windowObj.ShirAmiramNav;
  assert.ok(nav && typeof nav.showTab === 'function' && typeof nav.goBack === 'function');

  // Initial load at home
  nav.showTab('home');
  assert.equal(sections.home.classList.contains('hidden'), false);
  assert.equal(pushCount, 0);

  // Navigate home -> practice -> flashcards
  nav.showTab('practice');
  nav.showTab('flashcards');
  assert.equal(sections.flashcards.classList.contains('hidden'), false);
  assert.equal(location.hash, '#flashcards');
  assert.equal(pushCount, 2);

  // Browser back (or #flashcards-back -> goBack) returns to practice without pushing
  const pushesBeforeBack = pushCount;
  nav.goBack('practice');
  assert.equal(sections.practice.classList.contains('hidden'), false);
  assert.equal(sections.flashcards.classList.contains('hidden'), true);
  assert.equal(pushCount, pushesBeforeBack, 'popstate must not pushState');

  // Navigate practice -> song -> browser back -> practice -> browser back -> home
  nav.showTab('song');
  assert.equal(sections.song.classList.contains('hidden'), false);
  windowObj.history.back();
  assert.equal(sections.practice.classList.contains('hidden'), false);
  windowObj.history.back();
  assert.equal(sections.home.classList.contains('hidden'), false);

  // At depth 0, goBack falls back inside the app instead of calling history.back()
  nav.goBack('practice');
  assert.equal(sections.practice.classList.contains('hidden'), false);
});

test('31 songs count matches real app data (30 catalogue songs + 1 built-in song) and opens the real list', () => {
  assert.equal(content.songs.length, 30);
  // Profile stat card is an interactive button wired to #songs
  assert.match(html, /<button[^>]*id="me-songs-btn"[^>]*>[\s\S]*?id="me-songs"[\s\S]*?<\/button>/);
  assert.match(homeJs, /\$\("me-songs-btn"\)[\s\S]*?goTab\("songs"\)/);

  // renderSongs renders all real catalogue songs (no 10-song cap when unfiltered) + the built-in song card
  const renderSongsSrc = html.slice(
    html.indexOf('function renderSongs()'),
    html.indexOf('function initMediaLinkForm()'),
  );
  assert.match(renderSongsSrc, /A\.recommendSongs\(CONTENT\.songs,\s*targets,\s*targets\.length \? 10 : 0\)/);
  assert.match(renderSongsSrc, /id="songs-open-builtin"/);
  assert.match(renderSongsSrc, /Hold the Light/);
});
