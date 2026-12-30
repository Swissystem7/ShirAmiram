/* ShirAmiram turntable: the record on the home screen, and the smaller records of the other screens.
   Presentation only. The home record carries the lyrics that are on the song screen; its place is the
   place of the app's own song (window.ShirAmiramPlayer in index.html), so the needle always stands on
   the word that is being sung. Touch on the record goes back to that same player: a tap plays or stops,
   a drag moves in the song. The other records only read what their screen already shows. */
(function (root) {
  'use strict';

  var RINGS = [140.6, 116.6, 92.6];   // radius of each groove of lyrics, in the 300-unit record
  var RING_OF = [0, 0, 0, 1, 1, 1, 2, 2];
  var SLOTS = [0, 120, 240, 360, 480, 600, 732.5, 877.5, 1080]; // where each word waits; 1080 is word 0 again
  var FONT = 15;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /** Cuts the lyrics into one piece per highlighted word: [text before, word, text after].
      `lines` is a list of lines, each a list of { t: text, w: is it a highlighted word }.
      Text between two words belongs to the first one up to its last comma, the rest to the second. */
  function wordPieces(lines) {
    var out = [];
    (lines || []).forEach(function (line) {
      var before = '', between = '', cur = null;
      function close(more) {
        var cut = cur && more ? between.lastIndexOf(',') + 1 : between.length;
        if (cur) cur[2] = between.slice(0, cut).replace(/\s+$/, '');
        before = (cur ? between.slice(cut) : between).replace(/^\s+/, '');
        between = '';
      }
      line.forEach(function (part) {
        var text = String(part.t || '').replace(/\s+/g, ' ');
        if (!part.w) { between = (between + text).replace(/\s+/g, ' '); return; }
        close(true);
        cur = [before, text.trim(), ''];
        out.push(cur);
      });
      close(false);
    });
    return out;
  }

  function loopTime(t, loop) { var x = Number(t) % loop; return x < 0 ? x + loop : x || 0; }

  /** The word under the needle at `t` seconds, `n` words in a song of `loop` seconds. */
  function wordAt(t, n, loop) { return clamp(Math.floor(loopTime(t, loop) / (loop / n) + 1e-6), 0, n - 1); }

  /** How far the record has turned at `t` seconds, in degrees. It never jumps: the end meets the start. */
  function angleAt(t, n, loop) {
    var seg = loop / n;
    var u = loopTime(t, loop) / seg - 0.5;
    if (u < 0) u += n;
    var k = clamp(Math.floor(u), 0, n - 1);
    return SLOTS[k] + (SLOTS[k + 1] - SLOTS[k]) * (u - k);
  }

  /** The second in which word `i` stands exactly under the needle; `off` is its distance from the
      middle of its line, in degrees. */
  function restTime(i, off, n, loop) {
    var seg = loop / n;
    var span = off >= 0 ? SLOTS[i + 1] - SLOTS[i] : i ? SLOTS[i] - SLOTS[i - 1] : SLOTS[n] - SLOTS[n - 1];
    return clamp((i + 0.5 + off / span) * seg, i * seg + 0.01, (i + 1) * seg - 0.01);
  }

  /** "She _____ home" -> ["She ", " home"]; a sentence with no gap stays whole. */
  function gapParts(sentence) {
    var s = String(sentence || '');
    var m = /_{3,}/.exec(s);
    return m ? [s.slice(0, m.index), s.slice(m.index + m[0].length)] : [s, ''];
  }

  var TONES = [
    ['primary-200', 'primary-400', 'primary-900'], ['primary-50', 'primary-950', 'primary-600'],
    ['primary-100', 'accent-300', 'primary-700'], ['primary-900', 'primary-600', 'primary-100'],
    ['primary-300', 'accent-300', 'primary-800'], ['primary-950', 'primary-50', 'primary-300'],
    ['primary-800', 'accent-400', 'primary-200']
  ];
  var PICTURES = [3, 4, 5, 6, 10, 11, 20, 21, 27, 28, 31, 36, 42, 45, 47];

  /** The cover of a study song: a picture for some, drawn grooves in the same colours for the others. */
  function coverFor(id) {
    var n = Number(id) || 0;
    if (PICTURES.indexOf(n) !== -1) return { picture: `assets/deck/cover-${n}.webp`, background: '', ink: '' };
    var tone = TONES[n % 7].map(function (c) { return 'var(--' + c + ')'; });
    var wide = (6 - n % 6) % 6;
    var stops = [tone[0] + ' 12%', 'transparent 12.3%'];
    [22.1, 29.8, 37.4, 44.9, 52.5, 60.1].forEach(function (at, k) {
      var c = tone[k === wide ? 1 : 0];
      var end = at + (k === wide ? 3.1 : 0.8);
      stops.push('transparent ' + (at - 0.1).toFixed(1) + '%', c + ' ' + at + '%', c + ' ' + end.toFixed(1) + '%', 'transparent ' + (end + 0.2).toFixed(1) + '%');
    });
    return { picture: '', background: 'radial-gradient(circle at 50% 100%,' + stops.join(',') + '),' + tone[2], ink: tone[0] };
  }

  /** `n` arcs with a gap between them on a circle of radius r around c, clockwise from the top. */
  function arcs(n, r, c, gapDeg) {
    var out = [];
    function at(deg) {
      var a = (deg - 90) * Math.PI / 180;
      return (c + r * Math.cos(a)).toFixed(2) + ' ' + (c + r * Math.sin(a)).toFixed(2);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 360 / n + gapDeg / 2, b = (i + 1) * 360 / n - gapDeg / 2;
      out.push('M' + at(a) + 'A' + r + ' ' + r + ' 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + at(b));
    }
    return out;
  }

  /** Which picture the exam screen shows above the question: the gap on the groove, the round of
      questions, the chapters of the exam, the length of a text, or the result.
      Reading has its passage and listening its own record, so they get none. */
  function artFor(now) {
    if (now.result) return 'done';
    if (now.type === 'amirnet') return now.running ? 'amirnet' : now.plan ? 'plan' : '';
    var type = now.type === 'new' ? now.mode : now.type;
    if (type === 'writing') return now.text ? 'writing' : '';
    if (!now.question || ['cloze', 'grammar', 'word_formation', 'restatement'].indexOf(type) === -1) return '';
    return type !== 'restatement' && now.gap ? 'cloze' : 'restatement';
  }

  /** `n` marks for a text of `words` words: written ones, and the part between `min` and `max` to aim for. */
  function lengthMarks(words, n, min, max) {
    var out = [];
    for (let i = 1; i <= n; i++) {
      const at = i * max / n;
      out.push(words >= at ? (words >= min && words <= max ? 'right' : 'now') : at >= min ? 'aim' : 'next');
    }
    return out;
  }

  var api = { artFor: artFor, lengthMarks: lengthMarks, wordPieces: wordPieces, wordAt: wordAt, angleAt: angleAt, restTime: restTime, gapParts: gapParts, coverFor: coverFor, arcs: arcs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ShirAmiramTurntable = api;

  var doc = root.document;
  if (!doc || !doc.getElementById) return;
  function $(id) { return doc.getElementById(id); }
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function watch(el, opts, fn) { if (el && root.MutationObserver) new root.MutationObserver(fn).observe(el, opts); }
  var calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var PLAY = '<path d="M8 5.2v13.6a.6.6 0 0 0 .92.5l10.5-6.8a.6.6 0 0 0 0-1L8.92 4.7a.6.6 0 0 0-.92.5z"/>';
  var PAUSE = '<rect x="6.5" y="5" width="3.8" height="14" rx=".8"/><rect x="13.7" y="5" width="3.8" height="14" rx=".8"/>';

  // ---------- The home record ----------
  var pieces = [];
  var offs = [];
  var deck = null; // { words, label, fills, shown, playing, glide }

  function readLyrics() {
    return Array.prototype.map.call(doc.querySelectorAll('#song .lyric-line'), function (line) {
      return Array.prototype.map.call(line.childNodes, function (node) {
        return { t: node.textContent, w: node.nodeType === 1 && node.classList.contains('vocab-badge') };
      });
    });
  }

  function groove(id, r) {
    return '<path id="' + id + '" fill="none" d="M150 ' + (150 - r) + 'A' + r + ' ' + r + ' 0 0 0 150 ' + (150 + r) + 'A' + r + ' ' + r + ' 0 0 0 150 ' + (150 - r) + '"/>';
  }

  // Heebo is wider than its fallback, so the lines are measured again once it has loaded.
  function measure() {
    var ctx = null;
    try { ctx = doc.createElement('canvas').getContext('2d'); ctx.font = "700 100px 'Heebo'"; } catch (e) { ctx = null; }
    function w(s) { return ctx ? ctx.measureText(s).width / 100 : s.length * 0.43; }
    return pieces.map(function (p, i) {
      var r = RINGS[RING_OF[i]];
      var pre = p[0], all = w(pre + p[1] + p[2]);
      var room = r * 2 * Math.PI * (i > 5 ? 0.4 : 0.333) - 8;
      var size = Math.min(FONT, room / all);
      return { size: size, len: all * size, off: ((w(pre) + w(pre + p[1])) / 2 - all / 2) * size / r * 180 / Math.PI };
    });
  }

  function lyricsSVG(m) {
    return '<svg viewBox="0 0 300 300" direction="ltr">' + RINGS.map(function (r, k) { return groove('deck-g' + k, r); }).join('')
      + pieces.map(function (p, i) {
        return '<text transform="rotate(' + -(SLOTS[i] % 360) + ' 150 150)" font-size="' + m[i].size.toFixed(2) + '" text-anchor="middle">'
          + '<textPath href="#deck-g' + RING_OF[i] + '" startOffset="50%" textLength="' + m[i].len.toFixed(1) + '" lengthAdjust="spacing">'
          + '<tspan>' + esc(p[0]) + '</tspan><tspan class="deck-hit">' + esc(p[1]) + '</tspan><tspan>' + esc(p[2]) + '</tspan></textPath></text>';
      }).join('') + '</svg>';
  }

  function labelSVG(title, artist) {
    var words = title.split(' ');
    var top = words.shift();
    return '<svg viewBox="0 0 300 300" direction="ltr"><g transform="rotate(24 150 150)">'
      + '<circle cx="150" cy="150" r="45.5" stroke-width=".5"/><circle cx="150" cy="150" r="44" stroke-width=".25"/>'
      + '<text x="150" y="122.5" text-anchor="middle" font-weight="700" font-size="10.8">' + esc(top) + '</text>'
      + '<text x="150" y="134.5" text-anchor="middle" font-weight="700" font-size="10.8">' + esc(words.join(' ')) + '</text>'
      + '<text x="113" y="152" font-size="6.2">SA 00</text><text x="187" y="152" text-anchor="end" font-size="6.2">SIDE A</text>'
      + '<path d="M126 166H174" stroke-width=".35"/>'
      + '<text x="150" y="175" text-anchor="middle" font-size="6.4">' + esc(artist) + '</text>'
      + '<text x="150" y="184" text-anchor="middle" font-size="5.6">33⅓ RPM</text></g></svg>';
  }

  function player() { return root.ShirAmiramPlayer; }

  function initDeck() {
    var scene = $('deck-scene');
    pieces = wordPieces(readLyrics());
    if (!scene || pieces.length !== RING_OF.length || !player()) return;
    var title = $('home-song-title').textContent.trim();
    var artist = $('home-song-artist').textContent.trim();
    var m = measure();
    scene.innerHTML = '<i class="deck-pic" data-k="1"></i><i class="deck-pic" data-k="2"></i><i class="deck-pic" data-k="3"></i>'
      + '<div class="deck-label"><div class="deck-plane"><div class="deck-turn">' + labelSVG(title, artist) + '</div></div></div>'
      + '<div class="deck-lyrics"><div class="deck-plane"><div class="deck-turn">' + lyricsSVG(m) + '</div></div>'
      + '<div class="deck-arm"><i class="deck-pic" data-k="1"></i><i class="deck-pic" data-k="2"></i><i class="deck-pic" data-k="3"></i></div></div>';
    offs = m.map(function (x) { return x.off; });
    $('deck-note').textContent = title + ' · ' + artist;
    $('deck-count').textContent = pieces.length + ' מילים מסומנות';
    var steps = $('deck-steps');
    steps.innerHTML = pieces.map(function (p, i) {
      return '<li><button type="button" data-step="' + i + '"><span lang="en">' + esc(p[1]) + '</span></button></li>';
    }).join('');
    steps.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (b) glideTo(Number(b.dataset.step));
    });
    deck = { scene: scene, turns: scene.querySelectorAll('.deck-turn'), hits: scene.querySelectorAll('.deck-hit'), steps: steps.querySelectorAll('button'), word: -1, on: null, glide: 0 };

    $('deck-play').addEventListener('click', function () { $('btn-play').click(); });
    $('deck-restart').addEventListener('click', function () { player().seek(0); });
    $('deck-prev').addEventListener('click', function () { glideTo(deck.word - 1); });
    $('deck-next').addEventListener('click', function () { glideTo(deck.word + 1); });
    $('deck-say').addEventListener('click', function () { if (root.ShirAmiramSpeech) root.ShirAmiramSpeech.speak(pieces[deck.word][1]); });
    $('deck-keep').addEventListener('click', keepWord);
    initSpeed();
    initTouch();
    if (doc.fonts && doc.fonts.load) {
      doc.fonts.load("700 100px 'Heebo'").then(function () {
        var again = measure();
        offs = again.map(function (x) { return x.off; });
        deck.turns[1].innerHTML = lyricsSVG(again);
        deck.hits = scene.querySelectorAll('.deck-hit');
        deck.word = -1;
        paint(player().seconds(), player().playing());
      }).catch(function () {});
    }
    paint(player().seconds(), player().playing());
  }

  function initSpeed() {
    var select = $('speed'), btn = $('deck-speed');
    function show() {
      btn.textContent = select.value + '×';
      btn.setAttribute('aria-label', 'מהירות ' + select.value);
    }
    btn.addEventListener('click', function () {
      select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    select.addEventListener('change', show);
    show();
  }

  function restOf(i) { return restTime(i, offs[i] || 0, pieces.length, player().loop); }

  // Moves the song to a word. While it is stopped the record turns there; while it plays it goes at once.
  function glideTo(i) {
    var P = player();
    var to = restOf(clamp(i, 0, pieces.length - 1));
    root.cancelAnimationFrame(deck.glide);
    if (P.playing() || calm) { P.seek(to); return; }
    var from = P.seconds() ? loopTime(P.seconds(), P.loop) : restOf(0);
    var start = root.performance.now();
    (function step(now) {
      var u = clamp((now - start) / 700, 0, 1);
      if (P.playing()) return;
      P.seek(from + (to - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) deck.glide = root.requestAnimationFrame(step);
    })(start);
  }

  function initTouch() {
    var pad = $('deck-touch');
    var drag = null;
    // The word follows the finger: how far the groove moves in one second, at the size of this screen.
    function pace() { return 73 * deck.scene.getBoundingClientRect().width / deck.scene.offsetWidth * deck.scene.querySelector('.deck-plane').offsetWidth / 900; }
    pad.addEventListener('pointerdown', function (e) {
      root.cancelAnimationFrame(deck.glide);
      var P = player();
      drag = { x: e.clientX, t: P.seconds() ? loopTime(P.seconds(), P.loop) : restOf(0), far: 0, pace: pace() };
      try { pad.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is already gone */ }
    });
    pad.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var d = e.clientX - drag.x;
      drag.far = Math.max(drag.far, Math.abs(d));
      if (drag.far >= 5) player().seek(clamp(drag.t - d / drag.pace, 0, player().loop - 0.1));
    });
    pad.addEventListener('pointerup', function () {
      var tap = drag && drag.far < 5;
      drag = null;
      if (tap) $('btn-play').click();
    });
    pad.addEventListener('pointercancel', function () { drag = null; });
  }

  // The word waits in the same review pile as the missed words and the words of the song screen.
  function keepWord() {
    var word = pieces[deck.word][1];
    player().keep(word);
    paintKeep(word);
  }

  function paintKeep(word) {
    var S = root.ShirAmiramSRS;
    var kept = !!(S && S.loadState().cards[S.cardKey(word, root.AMIRAM_VOCAB_DATA)]);
    var b = $('deck-keep');
    b.disabled = kept;
    b.setAttribute('aria-label', kept ? 'מחכה בכרטיסיות' : 'הוספה לכרטיסיות');
  }

  function showWord(i) {
    var A = root.ShirAmiram;
    var entry = A && A.findWord(pieces[i][1]);
    var he = entry ? entry.translation : '';
    $('deck-en').textContent = pieces[i][1];
    $('deck-he').textContent = he;
    $('deck-he').dataset.size = he.length > 15 ? 's' : he.length > 11 ? 'm' : 'l';
    $('deck-type').textContent = entry ? 'סוג: ' + (A.CATEGORY_HE[entry.category] || entry.category) : '';
    deck.scene.dataset.ring = String(RING_OF[i] + 1);
    deck.hits.forEach(function (h, k) { h.classList.toggle('is-lit', k === i); });
    deck.steps.forEach(function (b, k) {
      b.dataset.state = k === i ? 'now' : k < i ? 'past' : 'next';
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    paintKeep(pieces[i][1]);
  }

  /** Called by the page on every tick of the song and on every move in it. */
  function paint(seconds, playing) {
    if (!deck) return;
    var n = pieces.length, loop = player().loop;
    var i = wordAt(seconds, n, loop);
    // Before the first note the needle already stands on the first word; the record then picks up speed.
    var rest = angleAt(restOf(0), n, loop);
    var angle = !seconds ? rest : angleAt(seconds, n, loop);
    var lead = loop / n;
    if (seconds && seconds < lead && playing) {
      const u = seconds / lead, ease = u * u * (3 - 2 * u);
      const raw = angle > 900 ? angle - 1080 : angle;
      angle = Math.max(rest, rest + (raw - rest) * ease);
    }
    if (!(calm && playing)) {
      const turn = 'rotate(' + angle.toFixed(3) + 'deg)';
      deck.turns[0].style.transform = turn;
      deck.turns[1].style.transform = turn;
    } else {
      const still = 'rotate(' + angleAt(restOf(i), n, loop).toFixed(3) + 'deg)';
      deck.turns[0].style.transform = still;
      deck.turns[1].style.transform = still;
    }
    if (i !== deck.word) { deck.word = i; showWord(i); }
    var label = playing ? 'השהיה' : seconds ? 'להמשיך ללמוד' : 'להתחיל לשיר';
    if (label !== deck.on) {
      deck.on = label;
      const b = $('deck-play');
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (playing ? PAUSE : PLAY) + '</svg>';
      b.setAttribute('aria-label', label);
      // A screen reader hears the new word when the learner moves to it, not every four seconds of the song.
      $('deck-word').setAttribute('aria-live', playing ? 'off' : 'polite');
      doc.body.classList.toggle('is-playing', !!playing);
    }
  }
  api.paint = paint;

  // ---------- Song screen: the wave fills up to the place in the song ----------
  var WAVE = [14, 20, 26, 32, 44, 56, 42, 30, 18, 24, 34, 48, 60, 50, 36, 26, 18, 28, 40, 54];
  function initWave() {
    var scrub = doc.querySelector('#song .player-scrub');
    var seek = $('seek'), timer = $('timer');
    if (!scrub || !seek) return;
    var wave = doc.createElement('div');
    wave.className = 'wave';
    for (let i = 0; i < 60; i++) {
      const bar = doc.createElement('i');
      bar.style.height = WAVE[i % WAVE.length] + 'px';
      wave.appendChild(bar);
    }
    scrub.appendChild(wave);
    function fill() {
      var pct = Number(seek.value) || 0;
      Array.prototype.forEach.call(wave.children, function (bar, i) { bar.classList.toggle('on', pct > 0 && i / 60 * 100 <= pct); });
    }
    seek.addEventListener('input', fill);
    watch(timer, { childList: true, characterData: true, subtree: true }, fill);
    fill();
  }

  // ---------- Exam screen: the record above the question ----------
  function initQuizArt() {
    var box = $('quiz-container'), art = $('quiz-art');
    if (!box || !art) return;
    var last = '';
    function on(group, prefix, other) {
      var b = doc.querySelector(group + ' [aria-pressed="true"]');
      return b ? b.id.replace(prefix, '') : other;
    }
    function hasGap(q) {
      var p = q && q.querySelector('p');
      return !!p && /_{3,}/.test(p.textContent);
    }
    function kind(q) {
      return artFor({
        type: on('.exam-types', 'exam-type-', 'cloze'), mode: on('#new-mode-bar', 'new-mode-', 'lecture'),
        question: !!q, gap: hasGap(q), text: !!box.querySelector('textarea'),
        plan: !!box.querySelector('[data-chapter]'), running: doc.body.classList.contains('is-exam'),
        result: !!box.querySelector('.exam-end[data-marks]')
      });
    }
    function draw() {
      var all = Array.prototype.slice.call(box.querySelectorAll('.quiz-q'));
      var q = box.querySelector('.quiz-q:not(.hidden)');
      var type = kind(q);
      if (art.dataset.type !== type) { art.dataset.type = type; art.innerHTML = ''; last = ''; }
      if (type === 'cloze') drawGap(q);
      else if (type === 'restatement') drawAnswers(all, q);
      else if (type === 'amirnet') drawChapters(q);
      else if (type === 'plan') drawRing(box.querySelectorAll('[data-chapter]').length, function () { return 'next'; });
      else if (type === 'done') drawMarks(box.querySelector('.exam-end').dataset.marks);
      else if (type === 'writing') drawLength();
    }
    function drawGap(q) {
      var p = q.querySelector('p');
      var parts = gapParts(p ? p.textContent : '');
      var right = q.querySelector('.quiz-opt.is-right');
      var typed = q.querySelector('input');
      // A typed word is written on the record while it is being typed; after the check, the right one.
      var word = right ? right.textContent : q.dataset.word || (typed ? typed.value.trim() : '');
      var size = right ? Math.max(4, word.length) : Math.max(7, word.length);
      var key = parts.join('|') + (right ? '' : size);
      if (key !== last) {
        last = key;
        const at = 441.7;
        const arc = size * 8.1 * 135 / 140.6, round = 2 * Math.PI * 135;
        const half = size * 4.05 + 7;
        art.innerHTML = '<div class="gap"><i class="gap-pic"></i><div class="deck-lyrics"><div class="deck-plane"><div class="deck-turn">'
          + '<svg viewBox="0 0 300 300" direction="ltr">' + groove('gap-g', RINGS[0])
          + '<text font-size="15" text-anchor="end"><textPath href="#gap-g" startOffset="' + (at - half) + '">' + esc(parts[0].trim()) + '</textPath></text>'
          + '<text font-size="15" text-anchor="start"><textPath href="#gap-g" startOffset="' + (at + half) + '">' + esc(parts[1].trim()) + '</textPath></text>'
          + '<g class="gap-hole">' + [16.5, 14.4].map(function (w) {
            return '<circle cx="150" cy="150" r="135" transform="rotate(90 150 150)" stroke-width="' + w + '" stroke-dasharray="' + arc.toFixed(1) + ' ' + (round - arc).toFixed(1) + '" stroke-dashoffset="' + (arc / 2).toFixed(1) + '"/>';
          }).join('') + '</g>'
          + '<text class="gap-word" font-size="15" text-anchor="middle"><textPath href="#gap-g" startOffset="' + at + '"></textPath></text></svg>'
          + '</div></div><div class="deck-arm"><i class="gap-needle"></i></div></div></div>';
      }
      var hole = art.querySelector('.gap-word textPath');
      if (hole.textContent !== word) hole.textContent = word;
      art.classList.toggle('is-answered', !!(right || q.dataset.word));
    }
    function mark(el) {
      if (!el) return 'next';
      if (el.querySelector('.is-wrong')) return 'wrong';
      if (el.querySelector('.is-right')) return 'right';
      return 'next';
    }
    function state(i, s) { var p = art.querySelectorAll('path')[i]; if (p && p.dataset.state !== s) p.dataset.state = s; }
    /** Marks along the edge of a wide record, `n` of them, `step` degrees each. */
    function edge(n, step) {
      if (last === 'a' + n) return;
      last = 'a' + n;
      var out = '';
      for (let i = 0; i < n; i++) {
        const a = 90 + (i - (n - 1) / 2) * step;
        const at = function (d) { var r = d * Math.PI / 180; return (195 + 300 * Math.cos(r)).toFixed(1) + ' ' + (-170 + 300 * Math.sin(r)).toFixed(1); };
        out += '<path d="M' + at(a - step / 2 + step / 10) + 'A300 300 0 0 1 ' + at(a + step / 2 - step / 10) + '"/>';
      }
      art.innerHTML = '<i class="record"></i><svg viewBox="0 0 390 150">' + out + '</svg>';
    }
    function drawAnswers(all, q) {
      edge(all.length, 3.5);
      all.forEach(function (el, i) { state(i, el === q && mark(q) === 'next' ? 'now' : mark(el)); });
    }
    /** The written text fills the edge; the marked part is the length to aim for. */
    function drawLength() {
      var B = root.ShirAmiramExamBank;
      var n = B ? B.wordCount(box.querySelector('textarea').value) : 0;
      if (!B) return;
      edge(30, 1.75);
      lengthMarks(n, 30, B.WRITING.min, B.WRITING.max).forEach(function (s, i) { state(i, s); });
    }
    function drawRing(n, stateOf) {
      if (last !== 'c' + n) {
        last = 'c' + n;
        art.innerHTML = '<i class="record"></i><svg viewBox="0 0 300 300">' + arcs(n, 126, 150, n > 12 ? 2.6 : 5).map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg><b dir="ltr"></b>';
      }
      for (let i = 0; i < n; i++) state(i, stateOf(i));
    }
    function drawChapters(q) {
      var m = /(\d+)\D+(\d+)/.exec($('amirnet-section').textContent);
      if (!m) { art.innerHTML = ''; last = ''; return; }
      var now = Number(m[1]) - 1;
      drawRing(Number(m[2]), function (i) { return !q || i < now ? 'past' : i === now ? 'now' : 'next'; });
      art.querySelector('b').textContent = $('amirnet-clock').textContent;
    }
    /** The result: one arc for each answer, in the order of the questions. */
    function drawMarks(marks) {
      drawRing(marks.length, function (i) { return marks[i] === '1' ? 'right' : 'wrong'; });
      art.querySelector('b').textContent = marks.replace(/0/g, '').length + '/' + marks.length;
    }
    watch(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-word'] }, draw);
    box.addEventListener('input', draw);
    watch($('amirnet-bar'), { childList: true, subtree: true, characterData: true }, draw);
    watch(doc.querySelector('.exam-types'), { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }, draw);
    draw();
  }

  // ---------- Karaoke: one arc for each word ----------
  function initKaraokeArt() {
    var art = $('karaoke-art'), words = $('karaoke-teleprompter');
    if (!art || !words) return;
    var n = 0;
    function draw() {
      var list = words.querySelectorAll('.karaoke-word');
      var count = list.length || 8;
      if (count !== n) {
        n = count;
        art.innerHTML = '<i class="record"></i><svg viewBox="0 0 300 300">' + arcs(n, 122, 150, 5.7).map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>';
      }
      art.querySelectorAll('path').forEach(function (p, i) {
        var c = list[i] ? list[i].classList : null;
        var state = !c ? 'next' : c.contains('hit') ? 'right' : c.contains('miss') ? 'wrong' : c.contains('active') ? 'now' : 'next';
        if (p.dataset.state !== state) p.dataset.state = state;
      });
    }
    watch(words, { childList: true }, draw);
    draw();
  }

  // ---------- Study songs: the sleeves behind the chosen one ----------
  function initCrate() {
    var select = $('suno-song-select'), crate = $('suno-crate');
    if (!select || !crate) return;
    var from = null, count = 0;
    function title(option) { return option.textContent.replace(/\s*\([^()]*\)\s*$/, ''); }
    function pick(i) {
      if (i < 0 || i >= select.options.length || i === select.selectedIndex) return;
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      place();
    }
    function build() {
      if (select.options.length === count) return;
      count = select.options.length;
      crate.innerHTML = Array.prototype.map.call(select.options, function (o, i) {
        var c = coverFor(o.value);
        var name = title(o), cut = name.lastIndexOf(' ');
        var last = name.slice(cut + 1);
        return '<span class="sleeve" data-i="' + i + '" style="' + (c.picture ? '' : 'background:' + c.background + ';color:' + c.ink) + '">'
          + (c.picture ? '' : '<span dir="ltr" lang="en"><small>SA ' + String(o.value).padStart(2, '0') + '</small>' + esc(name.slice(0, cut))
            + '<b style="font-size:' + Math.min(42, 268 / (last.length * 0.5)).toFixed(1) + 'px">' + esc(last) + '</b></span>') + '</span>';
      }).join('');
      place();
    }
    function place() {
      var at = select.selectedIndex;
      Array.prototype.forEach.call(crate.children, function (s, i) {
        var d = i - at;
        s.dataset.d = d < 0 ? 'gone' : d > 4 ? 'far' : String(d);
        // Pictures load only when their sleeve is near the front.
        if (d >= 0 && d < 7) { const c = coverFor(select.options[i].value); if (c.picture && !s.style.backgroundImage) s.style.backgroundImage = 'url(' + c.picture + ')'; }
      });
    }
    crate.addEventListener('pointerdown', function (e) { from = { x: e.clientX, y: e.clientY }; });
    crate.addEventListener('pointerup', function (e) {
      if (!from) return;
      var d = e.clientX - from.x;
      from = null;
      var s = e.target.closest('.sleeve');
      if (Math.abs(d) > 24) pick(select.selectedIndex + (d > 0 ? 1 : -1));
      else if (s) pick(Number(s.dataset.i));
    });
    select.addEventListener('change', place);
    watch(select, { childList: true }, build);
    build();
  }

  // ---------- Profile: every learned word lights its place on the record ----------
  function initWordsRecord() {
    var art = $('me-record'), section = $('dashboard');
    if (!art || !section) return;
    function draw() {
      if (section.classList.contains('hidden')) return;
      var S = root.ShirAmiramSRS;
      var list = root.AMIRAM_VOCAB_DATA || [];
      var cards = S ? S.loadState().cards || {} : {};
      var lit = list.map(function (w, i) {
        var c = cards[String(w.id)] || cards[w.word];
        return c && Number(c.box) >= 2 ? i : -1;
      }).filter(function (i) { return i >= 0; });
      art.querySelector('svg').innerHTML = lit.map(function (i) {
        var r = 133.1 - (i % 6) * 14.2;
        return '<circle cx="158.33" cy="158.33" r="' + r.toFixed(1) + '" stroke-dasharray="' + (r * 5.7 * Math.PI / 180).toFixed(2) + ' 2000" transform="rotate(' + (Math.floor(i / 6) * 7.2 - 89.25) + ' 158.33 158.33)"/>';
      }).join('');
      art.querySelector('b').textContent = $('me-words').textContent;
    }
    watch(section, { attributes: true, attributeFilter: ['class'] }, draw);
    watch($('me-words'), { childList: true, characterData: true, subtree: true }, draw);
    draw();
  }

  function init() {
    initDeck();
    initWave();
    initQuizArt();
    initKaraokeArt();
    initCrate();
    initWordsRecord();
  }
  var deferred = !!(doc.currentScript && doc.currentScript.defer);
  if (doc.readyState === 'loading' || deferred) doc.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
