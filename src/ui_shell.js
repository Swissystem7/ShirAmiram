/* ShirAmiram UI shell: bottom navigation groups + light/dark theme toggle.
   Presentation only. It drives the existing .tab-btn[data-tab] buttons by
   clicking them, so the tab logic in index.html stays the single source of truth. */
(function (root) {
  'use strict';

  // Order follows the approved design: home, songs, words, practice, me (right to left).
  var GROUPS = [
    { id: 'home', label: 'בית', tabs: ['home'] },
    { id: 'songs', label: 'שירים', tabs: ['song', 'songs', 'suno', 'karaoke'] },
    { id: 'words', label: 'מילים', tabs: ['vocab'] },
    { id: 'practice', label: 'תרגול', tabs: ['practice', 'quiz', 'flashcards', 'alias'] },
    { id: 'progress', label: 'אני', tabs: ['dashboard'] }
  ];
  var THEME_KEY = 'shiramiram-theme';
  var THEME_COLORS = { light: '#F5F8F5', dark: '#0B110C' };

  function groupForTab(tabId) {
    for (let i = 0; i < GROUPS.length; i++) {
      if (GROUPS[i].tabs.indexOf(tabId) !== -1) return GROUPS[i];
    }
    return null;
  }

  function normalizeTheme(value) {
    return value === 'light' ? 'light' : 'dark';
  }

  /** The saved choice, or the theme of the device when nothing was chosen yet. */
  function preferredTheme(stored, deviceIsLight) {
    if (stored === 'light' || stored === 'dark') return stored;
    return deviceIsLight ? 'light' : 'dark';
  }

  function nextTheme(current) {
    return normalizeTheme(current) === 'dark' ? 'light' : 'dark';
  }

  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FF}\u{25B6}\u{25C0}]️?/gu;

  var HAS_EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FF}\u{25B6}\u{25C0}]/u;

  function stripEmoji(text) {
    return String(text).replace(EMOJI, '').replace(/️/g, '').replace(/^[ \t]+/, '').replace(/[ \t]{2,}/g, ' ');
  }

  function scoreToPercent(score) {
    var n = Number(score);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n - 50)));
  }

  /** The part of the 50-150 line to fill: the whole way to a single score, only the span of a range ("85–110"). */
  function scoreSpan(text) {
    var m = /^\s*(\d+)\s*[–-]\s*(\d+)\s*$/.exec(String(text));
    return m ? [scoreToPercent(m[1]), scoreToPercent(m[2])] : [0, scoreToPercent(text)];
  }

  var NBSP = '\u00A0';
  var PUNCT_AFTER = /^[,.;:!?%)\]\}]/;

  // Hard space around a highlighted word, and no space before punctuation.
  // prev/next are the neighbouring text nodes, or null when there is none.
  function adjustHighlightNeighbors(prev, next) {
    var outPrev = prev;
    var outNext = next;
    if (typeof outPrev === 'string' && /\S/.test(outPrev)) {
      outPrev = outPrev.replace(/[\s\u00A0]+$/, '') + NBSP;
    }
    if (typeof outNext === 'string') {
      const rest = outNext.replace(/^[\s\u00A0]+/, '');
      if (rest && PUNCT_AFTER.test(rest)) outNext = rest;
      else if (rest) outNext = NBSP + rest;
    }
    return { prev: outPrev, next: outNext };
  }

  // "Hold the" + a line break + "Light" must stay two words when read as text.
  function ensureBreakSpace(prev) {
    if (typeof prev !== 'string') return prev;
    if (/\S/.test(prev) && !/[ \t\u00A0]$/.test(prev)) return prev + NBSP;
    return prev;
  }

  var api = { GROUPS: GROUPS, groupForTab: groupForTab, normalizeTheme: normalizeTheme, preferredTheme: preferredTheme, nextTheme: nextTheme,
    stripEmoji: stripEmoji, scoreToPercent: scoreToPercent, scoreSpan: scoreSpan,
    adjustHighlightNeighbors: adjustHighlightNeighbors, ensureBreakSpace: ensureBreakSpace };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ShirAmiramShell = api;

  var doc = root.document;
  if (!doc || !doc.getElementById) return;

  var ICONS = {
    home: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z"/>',
    songs: '<path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/>',
    words: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
    practice: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>',
    progress: '<path d="M15.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5"/>'
  };

  var UI_ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" stroke="none"/>',
    speaker: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'
  };
  function svg(inner) { return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>'; }

  function readStoredTheme() {
    try { return root.localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }

  function applyTheme(theme) {
    theme = normalizeTheme(theme);
    doc.documentElement.setAttribute('data-theme', theme);
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
    var btn = doc.getElementById('theme-toggle');
    if (btn) {
      let label = theme === 'dark' ? 'מצב בהיר' : 'מצב כהה';
      btn.innerHTML = svg(theme === 'dark' ? UI_ICONS.sun : UI_ICONS.moon) + '<span>' + label + '</span>';
      btn.setAttribute('aria-label', label);
      btn.title = label;
      // The label already names the action ("light mode"); aria-pressed on top of it made screen
      // readers announce "light mode, pressed" while the page was dark.
      btn.removeAttribute('aria-pressed');
    }
  }

  function initTheme() {
    // The learner's own choice wins; until there is one the page follows the device, also when it changes.
    var device = root.matchMedia ? root.matchMedia('(prefers-color-scheme: light)') : null;
    applyTheme(preferredTheme(readStoredTheme(), !!(device && device.matches)));
    if (device && device.addEventListener) device.addEventListener('change', function (e) {
      if (!readStoredTheme()) applyTheme(preferredTheme(null, e.matches));
    });
    var btn = doc.getElementById('theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var theme = nextTheme(doc.documentElement.getAttribute('data-theme'));
      applyTheme(theme);
      try { root.localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode: keep for this visit only */ }
    });
  }

  function initNav() {
    var bottom = doc.getElementById('bottom-nav');
    var subnav = doc.querySelector('nav[aria-label="מסכים"]');
    if (!bottom || !subnav) return;
    var lastTab = {};

    function tabButton(tabId) { return subnav.querySelector('.tab-btn[data-tab="' + tabId + '"]'); }

    function visibleTab() {
      var sections = doc.querySelectorAll('.tab-content');
      for (let i = 0; i < sections.length; i++) {
        if (!sections[i].classList.contains('hidden')) return sections[i].id;
      }
      return null;
    }

    function sync() {
      var tabId = visibleTab();
      var group = groupForTab(tabId);
      if (!group) return;
      lastTab[group.id] = tabId;
      var pressed = tabButton(tabId);
      if (pressed) pressed.setAttribute('aria-pressed', 'true');
      subnav.querySelectorAll('.tab-btn[data-tab]').forEach(function (b) {
        b.hidden = group.tabs.indexOf(b.dataset.tab) === -1;
      });
      subnav.setAttribute('data-single', String(group.tabs.length < 2));
      bottom.querySelectorAll('button').forEach(function (b) {
        if (b.dataset.group === group.id) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      doc.body.classList.toggle('is-practicing', tabId === 'quiz' || tabId === 'flashcards');
    }

    GROUPS.forEach(function (group) {
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.dataset.group = group.id;
      btn.innerHTML = '<span class="nav-pill"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[group.id] + '</svg></span><span>' + group.label + '</span>';
      btn.addEventListener('click', function () {
        var target = tabButton(lastTab[group.id] || group.tabs[0]);
        if (target) target.click();
        root.scrollTo(0, 0);
      });
      bottom.appendChild(btn);
    });

    // Tabs also change from inside the page (for example the empty-state button),
    // so follow the sections themselves instead of the clicks.
    if (root.MutationObserver) {
      let observer = new root.MutationObserver(sync);
      doc.querySelectorAll('.tab-content').forEach(function (sec) {
        observer.observe(sec, { attributes: true, attributeFilter: ['class'] });
      });
    }
    sync();
  }

  // ---- v2 screens: hero, mini player, practice hub, score ring, tidy-ups ----
  // Everything here mirrors state the app already keeps in the DOM; it never owns data.

  function goTab(tabId) {
    var b = doc.querySelector('nav[aria-label="מסכים"] .tab-btn[data-tab="' + tabId + '"]');
    if (b) b.click();
    root.scrollTo(0, 0);
  }

  function initPlayer() {
    var play = doc.getElementById('btn-play');
    var heroPlay = doc.getElementById('hero-play');
    var miniPlay = doc.getElementById('mini-play');
    var mini = doc.getElementById('mini-player');
    if (!play || !heroPlay || !miniPlay || !mini) return;
    var seek = doc.getElementById('seek');
    var timer = doc.getElementById('timer');
    var words = doc.querySelectorAll('#song article .vocab-badge').length;
    var heroWords = doc.getElementById('hero-words');
    if (heroWords && words) heroWords.textContent = words + ' מילים מסומנות';

    // paint runs on every timer tick and seek input. Write only what changed: rebuilding the buttons
    // or setting the same width again costs a style and layout pass (and wakes the polish observer).
    var a = doc.getElementById('hero-bar-fill'), b = doc.getElementById('mini-bar-fill'), t = doc.getElementById('hero-time');
    var last = { key: null, pct: null, time: null };
    function paint() {
      var on = play.getAttribute('aria-pressed') === 'true';
      var started = !!timer && timer.textContent !== '00:00';
      var label = on ? 'השהיה' : (started ? 'להמשיך ללמוד' : 'להתחיל לשיר');
      var key = (on ? 'on:' : 'off:') + label;
      if (key !== last.key) {
        last.key = key;
        heroPlay.innerHTML = svg(on ? UI_ICONS.pause : UI_ICONS.play) + '<span>' + label + '</span>';
        miniPlay.innerHTML = svg(on ? UI_ICONS.pause : UI_ICONS.play);
        miniPlay.setAttribute('aria-label', on ? 'השהיה' : 'ניגון');
      }
      var pct = seek ? Number(seek.value) || 0 : 0;
      if (pct !== last.pct) {
        last.pct = pct;
        if (a) a.style.width = pct + '%';
        if (b) b.style.width = pct + '%';
      }
      var time = timer ? timer.textContent : null;
      if (t && timer && time !== last.time) { last.time = time; t.textContent = time; }
    }
    function placeMini() {
      var song = doc.getElementById('song');
      mini.hidden = !song || !song.classList.contains('hidden');
      doc.body.classList.toggle('has-mini', !mini.hidden);
    }
    heroPlay.addEventListener('click', function () { play.click(); });
    miniPlay.addEventListener('click', function () { play.click(); });
    var open = doc.getElementById('mini-open');
    if (open) open.addEventListener('click', function () { goTab('song'); });
    if (root.MutationObserver) {
      new root.MutationObserver(paint).observe(play, { attributes: true, attributeFilter: ['aria-pressed'] });
      if (timer) new root.MutationObserver(paint).observe(timer, { childList: true, characterData: true, subtree: true });
      let song = doc.getElementById('song');
      if (song) new root.MutationObserver(placeMini).observe(song, { attributes: true, attributeFilter: ['class'] });
    }
    if (seek) seek.addEventListener('input', paint);
    paint(); placeMini();
  }

  function initHub() {
    doc.querySelectorAll('[data-hub-tab]').forEach(function (card) {
      card.addEventListener('click', function () {
        goTab(card.getAttribute('data-hub-tab'));
        var extra = card.getAttribute('data-hub-click');
        var target = extra && doc.getElementById(extra);
        if (target) target.click();
      });
    });
  }

  function initScoreRing() {
    var score = doc.getElementById('amiram-score-display');
    if (!score || !score.parentElement) return;
    var ring = score.parentElement;
    ring.classList.add('score-ring');
    function paint() {
      var span = scoreSpan(score.textContent);
      ring.style.setProperty('--from', span[0] + '%');
      ring.style.setProperty('--pct', span[1] - span[0] + '%');
    }
    if (root.MutationObserver) new root.MutationObserver(paint).observe(score, { childList: true, characterData: true, subtree: true });
    paint();
  }

  function initAdvanced() {
    // The song library mixes the catalogue with import and export tools. Fold the tools away.
    var songs = doc.getElementById('songs');
    if (!songs) return;
    var firstRule = null;
    for (let i = 0; i < songs.children.length; i++) {
      if (songs.children[i].tagName === 'HR') { firstRule = songs.children[i]; break; }
    }
    if (!firstRule) return;
    var details = doc.createElement('details');
    details.className = 'advanced';
    var summary = doc.createElement('summary');
    summary.textContent = 'כלים מתקדמים: שמע מקומי, תזמון וייצוא';
    details.appendChild(summary);
    songs.insertBefore(details, firstRule);
    var node = firstRule;
    while (node) { let next = node.nextSibling; details.appendChild(node); node = next; }
    var status = doc.getElementById('content-status');
    var coverage = status && status.nextElementSibling;
    if (coverage && coverage.tagName === 'P') details.insertBefore(coverage, summary.nextSibling);
  }

  function spaceHighlights(scope) {
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('.vocab-badge, .rc-target-word, .teleprompter-token-btn, .karaoke-word').forEach(function (el) {
      var prev = el.previousSibling;
      var next = el.nextSibling;
      var prevText = prev && prev.nodeType === 3 ? prev.nodeValue : null;
      var nextText = next && next.nodeType === 3 ? next.nodeValue : null;
      var edited = adjustHighlightNeighbors(prevText, nextText);
      if (prev && prev.nodeType === 3 && edited.prev !== prevText && edited.prev != null) prev.nodeValue = edited.prev;
      if (next && next.nodeType === 3 && edited.next !== nextText && edited.next != null) next.nodeValue = edited.next;
    });
    scope.querySelectorAll('.hero-title br').forEach(function (br) {
      var prev = br.previousSibling;
      if (!prev || prev.nodeType !== 3) return;
      var fixed = ensureBreakSpace(prev.nodeValue);
      if (fixed !== prev.nodeValue) prev.nodeValue = fixed;
    });
  }

  function polish(scope) {
    // Emoji used as icons read as unfinished: labels keep their text, icon-only buttons get a drawn icon.
    var walker = doc.createTreeWalker(scope, 4, null);
    var nodes = [], n;
    for (n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
    nodes.forEach(function (t) {
      var el = t.parentElement;
      if (!el || /^(SCRIPT|STYLE|TEXTAREA|PRE|OPTION)$/.test(el.tagName)) return;
      // Only text that holds an emoji is touched; otherwise the space after <b>10</b> would be lost.
      if (!HAS_EMOJI.test(t.nodeValue)) return;
      var clean = stripEmoji(t.nodeValue);
      if (clean === t.nodeValue) return;
      var speaker = t.nodeValue.indexOf('🔊') !== -1;
      if (el.tagName === 'BUTTON' && !clean.trim() && el.childNodes.length === 1) {
        el.innerHTML = svg(speaker ? UI_ICONS.speaker : UI_ICONS.play);
      } else if (el.tagName === 'BUTTON' && speaker && !el.querySelector('svg')) {
        t.nodeValue = ' ' + clean;
        el.insertAdjacentHTML('afterbegin', svg(UI_ICONS.speaker));
      } else {
        t.nodeValue = clean;
      }
    });
    spaceHighlights(scope);
    if (scope.querySelectorAll) {
      scope.querySelectorAll('#vocab-table tr').forEach(function (tr) {
        var m = /רמה\s*([ABC])/.exec(tr.textContent || '');
        if (m) tr.setAttribute('data-level', m[1]);
      });
    }
  }

  function initPolish() {
    var main = doc.querySelector('main');
    if (!main || !doc.createTreeWalker) return;
    // What is on screen is polished now; hidden screens wait for an idle moment or for the moment they
    // open, whichever comes first. Walking the whole page at start-up was the longest task on a phone.
    var waiting = [];
    Array.prototype.forEach.call(main.children, function (el) {
      if (el.classList.contains('tab-content') && el.classList.contains('hidden')) waiting.push(el);
    });
    Array.prototype.forEach.call(doc.body.children, function (el) {
      if (el === main) {
        Array.prototype.forEach.call(main.children, function (c) { if (waiting.indexOf(c) === -1) polish(c); });
      } else if (el.tagName !== 'SCRIPT') {
        polish(el);
      }
    });
    function take(el) {
      var i = waiting.indexOf(el);
      if (i === -1) return;
      waiting.splice(i, 1);
      polish(el);
    }
    var idle = root.requestIdleCallback || function (fn) { return root.setTimeout(fn, 50); };
    // A hidden screen is polished one child element at a time while the browser has idle time, so even
    // the 300-row word table does not become one long task. Opening the screen finishes it at once.
    var queue = [];
    function drain(deadline) {
      var left = function () { return deadline && deadline.timeRemaining ? deadline.timeRemaining() : 8; };
      var start = Date.now();
      while (waiting.length && (left() > 4 && Date.now() - start < 12)) {
        const sec = waiting[0];
        if (!queue.length || queue.owner !== sec) { queue = Array.prototype.slice.call(sec.children); queue.owner = sec; }
        if (queue.length) polish(queue.shift());
        if (!queue.length) { waiting.splice(0, 1); queue = []; }
      }
      if (waiting.length) idle(drain, { timeout: 2000 });
    }
    idle(drain, { timeout: 2000 });
    if (!root.MutationObserver) {
      while (waiting.length) take(waiting[0]);
      return;
    }
    waiting.slice().forEach(function (sec) {
      var obs = new root.MutationObserver(function () {
        if (!sec.classList.contains('hidden')) { take(sec); obs.disconnect(); }
      });
      obs.observe(sec, { attributes: true, attributeFilter: ['class'] });
    });
    // Later changes: polish only the parts that changed, not all of main.
    var targets = [];
    var pending = false;
    function inWaiting(node) {
      return waiting.some(function (sec) { return sec.contains(node); });
    }
    new root.MutationObserver(function (records) {
      records.forEach(function (r) {
        if (targets.indexOf(r.target) === -1) targets.push(r.target);
      });
      if (pending) return;
      pending = true;
      root.setTimeout(function () {
        pending = false;
        var list = targets;
        targets = [];
        list.forEach(function (t) {
          if (!t.isConnected || inWaiting(t)) return;
          if (list.some(function (o) { return o !== t && o.contains(t); })) return;
          polish(t);
        });
      }, 60);
    }).observe(main, { childList: true, subtree: true });
  }

  function initLanding() {
    // A refresh in the middle of a round stays on that round.
    var bank = root.ShirAmiramExamBank;
    if (root.location.hash === '#quiz' && bank && bank.latestRound()) return;
    // The approved design opens on the home screen. Run after the app's own start-up picked its tab.
    root.setTimeout(function () { goTab('home'); }, 0);
  }

  function initStartPractice() {
    var btn = doc.getElementById('btn-start-practice');
    if (!btn) return;
    btn.addEventListener('click', function () { goTab('practice'); });
  }

  function initScreens() { initPlayer(); initHub(); initScoreRing(); initAdvanced(); initStartPractice(); initPolish(); initLanding(); }

  function initFreshness() {
    // Right after a release the page can arrive new while cached styles and scripts are still
    // the old ones. When the new service worker takes over, reload once so they match.
    var sw = root.navigator && root.navigator.serviceWorker;
    if (!sw || !sw.controller) return;
    var reloaded = false;
    sw.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      root.location.reload();
    });
  }

  function initStatus() {
    // The offline badge appears when the connection drops; as a status region screen readers say so too.
    var badge = doc.getElementById('offline-badge');
    if (badge && !badge.hasAttribute('role')) badge.setAttribute('role', 'status');
  }

  function init() { initTheme(); initNav(); initScreens(); initStatus(); initFreshness(); }
  // Loaded with defer the document is already 'interactive', but init must still wait for the page's
  // own DOMContentLoaded start-up in index.html, as it did when the scripts were not deferred.
  var deferred = !!(doc.currentScript && doc.currentScript.defer);
  if (doc.readyState === 'loading' || deferred) doc.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
