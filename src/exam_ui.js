// ShirAmiram: screens of the exam chapters that need more than four buttons.
//
// - Full timed exam (amirnet_timed.js): seven or eight chapters, each with its own clock; inside a
//   chapter the learner moves freely, changes answers and flags questions, like in the exam software.
// - Practice for the newer chapters: word formation (typed), lecture or conversation, text continuation, writing.
// - End screens, with every mistake and its explanation.
// The spoken clips use the device's own English voice (Web Speech API). When there is none, the text shows.
// index.html owns the quiz tab and calls start(); this file draws inside #quiz-container.
(function (root) {
  'use strict';
  var doc = root.document;
  var B = root.ShirAmiramExamBank, AM = root.ShirAmiramAmirnet;
  if (!doc || !B || !AM) return;

  var SIMS_KEY = 'shiramiram:sims:v1';
  var DRAFT_KEY = 'shiramiram:writing-draft';
  var LEVEL_HE = B.LEVEL_HE;
  var NOT_OFFICIAL = 'זו הערכה של האפליקציה לתרגול, לא ציון רשמי. כל מוסד קובע בעצמו לאיזו רמה הציון מתאים.';
  var ctx = null, timer = 0, player = null;
  var $ = function (id) { return doc.getElementById(id); };

  function el(tag, className, text) {
    var n = doc.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }
  function en(tag, className, text) { var n = el(tag, className, text); n.dir = 'ltr'; n.lang = 'en'; return n; }
  function button(text, onClick, primary) {
    var b = el('button', primary ? 'exam-btn is-primary' : 'exam-btn', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function box() { var c = $('quiz-container'); c.textContent = ''; return c; }
  function read(key) { try { return JSON.parse(root.localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, v) { try { root.localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  // The page itself does not scroll, its main area does.
  function top() { $('quiz').scrollIntoView({ block: 'start' }); }

  function stop() {
    clearInterval(timer);
    timer = 0;
    if (player) { player.stop(); player = null; }
    doc.body.classList.remove('is-exam');
  }
  /** Leaving the screen: the clip stops, the exam clock goes on like in the exam hall. */
  function pause() { if (player) player.stop(); }

  // ---------- Listening ----------
  function voices() {
    try { return (root.speechSynthesis.getVoices() || []).filter(function (v) { return /^en/i.test(v.lang); }); } catch (e) { return []; }
  }
  function voiceFor(speaker) {
    var list = voices();
    var female = /female|samantha|zira|aria|jenny|susan|karen|moira|tessa|victoria|joanna/i;
    var male = /(^|[^e])male|daniel|david|guy|alex|george|mark|fred|james/i;
    var want = speaker === 'M' ? male : female;
    var hit = list.find(function (v) { return want.test(v.name); });
    return { voice: hit || list[0] || null, pitch: hit ? 1 : speaker === 'M' ? 0.75 : speaker === 'W' ? 1.2 : 1 };
  }

  function clipPlayer(clip, title, onFail) {
    var parts = B.speechParts(clip.turns);
    var at = 0, playing = false, token = 0;
    var wrap = el('div', 'clip');
    wrap.append(el('div', 'clip-title', title));
    var bar = el('div', 'clip-bar');
    var fill = el('i');
    bar.append(fill);
    var rate = el('select');
    rate.setAttribute('aria-label', 'מהירות ההשמעה');
    [['0.8', 'לאט'], ['1', 'רגיל']].forEach(function (r) { var o = el('option', '', r[1]); o.value = r[0]; rate.append(o); });
    rate.value = '1';
    var play = button('השמעה', function () { if (playing) pause(); else go(); }, true);
    var again = button('מההתחלה', function () { pause(); at = 0; paint(); go(); });
    var row = el('div', 'exam-row');
    row.append(play, again, rate);
    var text = el('div', 'clip-text');
    text.hidden = true;
    clip.turns.forEach(function (t) {
      var names = { W: 'Woman: ', M: 'Man: ', N: '' };
      text.append(en('div', '', (clip.turns.length > 1 ? names[t[0]] : '') + t[1]));
    });
    var note = el('div', 'exam-note', 'אורך: בערך ' + B.speechSeconds(clip.turns) + ' שניות. כדאי עם אוזניות.');
    wrap.append(row, bar, note, text);

    function paint() {
      wrap.classList.toggle('is-playing', playing);
      fill.style.width = Math.round(at / parts.length * 100) + '%';
      play.textContent = playing ? 'השהיה' : at >= parts.length ? 'השמעה חוזרת' : at ? 'המשך' : 'השמעה';
    }
    function fail() {
      pause();
      note.textContent = 'במכשיר הזה אין כרגע קול באנגלית, לכן הטקסט מוצג לקריאה.';
      text.hidden = false;
      if (onFail) onFail();
    }
    function pause() {
      token++;
      playing = false;
      try { root.speechSynthesis.cancel(); } catch (e) { /* no speech here */ }
      paint();
    }
    function go() {
      if (!root.speechSynthesis || !root.SpeechSynthesisUtterance) { fail(); return; }
      if (at >= parts.length) at = 0;
      try { root.speechSynthesis.cancel(); } catch (e) { /* nothing was playing */ }
      playing = true;
      var mine = ++token;
      paint();
      var started = false;
      // Some browsers accept the text and stay silent: after a short wait, show it instead.
      root.setTimeout(function () { if (mine === token && !started) fail(); }, 3500);
      (function next() {
        if (mine !== token) return;
        if (at >= parts.length) { playing = false; token++; paint(); return; }
        var part = parts[at];
        var u = new root.SpeechSynthesisUtterance(part.text);
        var v = voiceFor(part.speaker);
        u.lang = 'en-US';
        if (v.voice) { u.voice = v.voice; u.lang = v.voice.lang; }
        u.pitch = v.pitch;
        u.rate = Number(rate.value) || 1;
        u.onstart = function () { started = true; };
        u.onend = function () { if (mine !== token) return; started = true; at++; paint(); next(); };
        u.onerror = function (e) {
          if (mine !== token) return;
          // Another sound cut this one off: that is a pause, not a missing voice.
          if (e && (e.error === 'interrupted' || e.error === 'canceled')) pause(); else fail();
        };
        root.speechSynthesis.speak(u);
      })();
    }
    paint();
    return { el: wrap, stop: pause, reveal: function () { text.hidden = false; } };
  }
  function showPlayer(into, clip, title) {
    if (player) player.stop();
    player = clipPlayer(clip, title);
    into.append(player.el);
    return player;
  }

  // ---------- Question pieces shared by practice and exam ----------
  function longOptions(options) {
    return options.some(function (o) { return String(o && o.text != null ? o.text : o).length > 26; });
  }
  function questionText(q) { return q.source_sentence || q.question || ''; }
  function optionText(o) { return typeof o === 'object' ? o.text : o; }
  function rightAnswer(q) {
    if (q.answers) return q.answers[0];
    if (typeof q.correct_index === 'number') return q.options[q.correct_index];
    if (q.source_sentence) return optionText(q.options.find(function (o) { return o.is_correct; }) || '');
    return q.answer;
  }
  function isRight(q, given) {
    if (given == null || given === '') return false;
    if (q.answers) return B.checkTyped(q, given).correct;
    return String(given) === String(rightAnswer(q));
  }
  function explanationOf(q) { return q.explanation_he || q.hebrew_explanation || q.explanation || ''; }

  function card(q) {
    var c = el('div', 'quiz-q');
    // The gap is a box in the line, like in the other questions; its underscores stay in the text.
    var p = en('p', 'quiz-text');
    questionText(q).split(/(_{3,})/).forEach(function (part) { p.append(/^_{3,}$/.test(part) ? el('span', 'quiz-gap', part) : part); });
    c.append(p);
    if (q.base) {
      var chip = el('div', 'exam-base');
      chip.append(el('span', '', 'מילת הבסיס:'), en('b', '', q.base));
      c.append(chip);
    }
    return c;
  }
  // The button that brought the learner here is gone: put keyboard focus on the new question.
  function focusCard(node) {
    node.tabIndex = -1;
    node.style.outline = 'none';
    node.focus({ preventScroll: true });
  }
  function optionButtons(q, given, onPick) {
    var wrap = el('div', 'quiz-opts' + (longOptions(q.options) ? ' is-long' : ''));
    q.options.forEach(function (o) {
      var t = optionText(o);
      var b = en('button', 'quiz-opt' + (given === t ? ' selected' : ''), t);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(given === t));
      b.addEventListener('click', function () { onPick(t, b, wrap); });
      wrap.append(b);
    });
    return wrap;
  }
  function typedInput(value) {
    var i = en('input', 'exam-input');
    i.type = 'text';
    i.value = value || '';
    i.autocomplete = 'off';
    i.spellcheck = false;
    i.setAttribute('autocapitalize', 'none');
    i.setAttribute('autocorrect', 'off');
    i.setAttribute('aria-label', 'המילה החסרה');
    return i;
  }

  /** What each option means, after the answer: a wrong option is a word worth knowing too. */
  function glossary(q) {
    if (!q || !Array.isArray(q.options_he)) return null;
    var g = el('div', 'quiz-gloss');
    q.options.forEach(function (o, i) {
      if (!q.options_he[i]) return;
      var row = el('div', o === q.answer ? 'is-answer' : '');
      row.append(en('b', '', o), el('span', '', q.options_he[i]));
      g.append(row);
    });
    return g;
  }

  function mistakes(list) {
    var wrap = el('div', 'exam-review');
    if (!list.length) return wrap;
    wrap.append(el('h3', '', list.length === 1 ? 'טעות אחת לעבור עליה' : list.length + ' טעויות לעבור עליהן'));
    list.forEach(function (m) {
      var d = el('details');
      var s = el('summary');
      s.dir = 'ltr';
      s.append(en('span', '', questionText(m.q)));
      d.append(s);
      var yours = el('div');
      yours.append(el('span', '', m.given ? 'התשובה שלך: ' : 'לא נענתה'), en('span', '', m.given || ''));
      var right = el('div', 'is-answer');
      right.append(el('span', '', 'התשובה הנכונה: '), en('b', '', rightAnswer(m.q)));
      d.append(yours, right, el('div', '', explanationOf(m.q)));
      var g = glossary(m.q);
      if (g) d.append(g);
      wrap.append(d);
    });
    return wrap;
  }

  // ---------- End of a practice round ----------
  /** Right and wrong in the order of the questions, for the record above the result. */
  function marks(results) { return results.map(function (r) { return r === true ? '1' : '0'; }).join(''); }
  function goMode(id) { var b = $(id); if (b) b.click(); top(); }

  function practiceSummary(o) {
    stop();
    var c = box();
    ctx.setScreen({ score: false, reset: false });
    var right = o.results.filter(function (r) { return r === true; }).length;
    var panel = el('div', 'exam-end');
    panel.dataset.marks = marks(o.items.map(function (_, i) { return o.results[i]; }));
    if (o.placement) {
      var res = B.gradePlacement(o.items, o.results);
      B.savePlacement(res);
      panel.append(el('h2', 'hero', 'מתחילים מ' + LEVEL_HE[res.level]));
      panel.append(el('div', 'exam-big', res.estimate.low + ' עד ' + res.estimate.high));
      panel.append(el('div', 'exam-note', 'הערכה ראשונה על הסולם של אמירנט (50 עד 150), לפי 12 שאלות. ' + NOT_OFFICIAL));
      res.perLevel.forEach(function (l) { panel.append(line(LEVEL_HE[l.level], l.correct + ' מתוך ' + l.total)); });
      var letter = res.level.charAt(0).toLowerCase();
      panel.append(row([
        button('תרגול ב' + LEVEL_HE[res.level], function () { goMode('quiz-mode-amiram-' + letter); }, true),
        button('סימולציה מלאה', function () { goMode('exam-type-amirnet'); })
      ]));
    } else {
      panel.append(el('h2', '', right + ' מתוך ' + o.items.length + ' נכונות'));
      panel.append(row([button('עוד סבב', o.again, true)]));
    }
    c.append(panel, mistakes(o.items.map(function (q, i) { return { q: q, given: o.given[i], ok: o.results[i] }; }).filter(function (m) { return m.ok !== true; })));
    ctx.progress(o.items.length, o.items.length);
    top();
  }
  function line(name, value) {
    var d = el('div', 'exam-line');
    d.append(el('span', '', name), el('b', '', value));
    return d;
  }
  function row(nodes) { var r = el('div', 'exam-row'); r.append.apply(r, nodes); return r; }

  // ---------- Practice: the newer chapters ----------
  function practice(mode) {
    var K = ctx.bank();
    var name = 'new:' + mode;
    var saved = B.loadRound(name);
    var steps = [];
    ctx.setScreen({ score: false, reset: true });
    if (saved) {
      steps = saved.steps.map(function (s) { return { q: s.q, clip: saved.clips[s.clip], title: s.title, seen: s.seen }; });
    } else if (mode === 'lecture') {
      var set = B.pickFresh('lecture', K.lectures, 1)[0];
      B.markSeen('lecture', set.id);
      set.clips.forEach(function (clip) {
        clip.questions.forEach(function (q) { steps.push({ q: B.prepare(q), clip: clip, title: clip.title_he }); });
      });
    } else if (mode === 'continuation') {
      B.pickFresh('continuation', K.continuations, 4).forEach(function (q) { steps.push({ q: B.prepare(q), clip: q, title: q.title_he, seen: ['continuation', q.id] }); });
    } else {
      B.pickFresh('word_formation', K.word_formation, 8).forEach(function (q) { steps.push({ q: q, seen: ['word_formation', q.id] }); });
    }
    var results = saved ? saved.results : [], given = saved ? saved.given : [];
    function keep(at) {
      var clips = [];
      B.saveRound(name, {
        steps: steps.map(function (s) {
          if (s.clip && clips.indexOf(s.clip) === -1) clips.push(s.clip);
          return { q: s.q, clip: clips.indexOf(s.clip), title: s.title, seen: s.seen };
        }), clips: clips, results: results, given: given, at: at
      });
    }

    // again: the question was answered before the page closed, so it is shown answered and not counted twice.
    function show(i, again) {
      var step = steps[i], q = step.q, c = box();
      ctx.progress(i + 1, steps.length);
      var sound = null;
      if (step.clip) {
        // The next question may be about the same clip: keep it, with the learner's place in it.
        if (i && steps[i - 1].clip === step.clip && player) { c.append(player.el); sound = player; } else sound = showPlayer(c, step.clip, step.title);
      }
      var node = card(q);
      var fb = el('div', 'quiz-fb');
      fb.setAttribute('aria-live', 'polite');
      function answered(value, right, message) {
        results[i] = right;
        given[i] = value;
        fb.dataset.result = right ? 'ok' : 'bad';
        if (q.answers) node.dataset.word = q.answers[0];
        fb.textContent = message;
        fb.append(el('div', '', explanationOf(q)));
        if (step.seen && !again) B.markSeen(step.seen[0], step.seen[1]);
        var lastOfClip = step.clip && (!steps[i + 1] || steps[i + 1].clip !== step.clip);
        if (sound && lastOfClip) sound.reveal();
        if (!again) { ctx.record(q, 'new', right, i); keep(i); }
        var next = $('quiz-next');
        next.textContent = i + 1 < steps.length ? 'לשאלה הבאה' : 'לסיכום';
        next.classList.remove('hidden');
        next.onclick = function () {
          next.classList.add('hidden');
          if (i + 1 < steps.length) { keep(i + 1); show(i + 1); return; }
          B.dropRound(name);
          practiceSummary({ items: steps.map(function (s) { return s.q; }), results: results, given: given, again: function () { start(ctx, 'new', mode); } });
        };
        next.focus();
      }
      if (q.answers) {
        var form = el('form', 'exam-row');
        var input = typedInput('');
        var check = el('button', 'exam-btn is-primary', 'בדיקה');
        check.type = 'submit';
        form.append(input, check);
        form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
        var submit = function () {
          var r = B.checkTyped(q, input.value);
          if (r.empty || input.disabled) return;
          input.disabled = true;
          check.disabled = true;
          var word = q.answers[0] + ' (' + q.answer_he + ')';
          answered(input.value.trim(), r.correct, r.correct ? 'נכון: ' + word + '.' : r.sameAsBase ? 'צריך לשנות את מילת הבסיס. התשובה: ' + word + '.'
            : (r.close ? 'כמעט, טעות של אות אחת. ' : 'לא נכון. ') + 'התשובה: ' + word + '.');
        };
        if (again) input.value = given[i];
        node.append(form);
      } else {
        node.append(optionButtons(q, null, function (t, b, wrap) {
          var right = isRight(q, t);
          wrap.querySelectorAll('button').forEach(function (x) {
            x.disabled = true;
            if (x.textContent === rightAnswer(q)) x.classList.add('is-right');
          });
          if (!right) b.classList.add('is-wrong');
          answered(t, right, right ? 'נכון.' : 'לא נכון.');
        }));
      }
      node.append(fb);
      c.append(node);
      if (i) focusCard(node);
      if (again && submit) submit();
      else if (again) node.querySelectorAll('.quiz-opt').forEach(function (b) { if (!b.disabled && b.textContent === given[i]) b.click(); });
      top();
    }
    var first = saved ? saved.at : 0;
    show(first, given[first] != null);
  }

  // ---------- Writing ----------
  function writingBox(task, value, onInput) {
    var wrap = el('div', 'quiz-q');
    wrap.append(en('p', '', task.prompt), el('div', 'exam-note', task.prompt_he));
    var count = el('div', 'exam-count');
    var area = en('textarea', 'exam-input');
    area.rows = 10;
    area.value = value || '';
    area.spellcheck = false;
    area.setAttribute('aria-label', 'הטקסט שלך באנגלית');
    function paint() {
      var n = B.wordCount(area.value);
      var ok = n >= B.WRITING.min && n <= B.WRITING.max;
      count.dataset.ok = String(ok);
      count.textContent = n + ' מילים. היעד בתרגול: ' + B.WRITING.min + ' עד ' + B.WRITING.max + '.';
    }
    area.addEventListener('input', function () { paint(); if (onInput) onInput(area.value); });
    paint();
    wrap.append(count, area);
    return { el: wrap, area: area };
  }
  function writingFeedback(task, text) {
    var a = B.analyzeWriting(text, ctx.vocab());
    var d = el('div', 'exam-end');
    d.append(el('h3', '', 'בדיקה טכנית של הטקסט'));
    d.append(line('מילים', a.words + (a.inRange ? ' (בטווח)' : a.words < B.WRITING.min ? ' (קצר מדי)' : ' (ארוך מדי)')));
    d.append(line('פסקאות', String(a.paragraphs)));
    d.append(line('מילות קישור', a.connectors.length ? '' : 'אין'));
    if (a.connectors.length) d.append(en('div', 'exam-note', a.connectors.join(', ')));
    d.append(line('מילים מרשימת הלימוד', a.examWords.length ? '' : 'אין'));
    if (a.examWords.length) d.append(en('div', 'exam-note', a.examWords.join(', ')));
    if (a.notes.length) {
      var ul = el('ul');
      a.notes.forEach(function (n) { ul.append(el('li', '', n)); });
      d.append(ul);
    }
    d.append(el('h3', '', 'לשאול את עצמך'));
    var q = el('ul');
    ['עניתי על השאלה כבר בפסקה הראשונה?', 'לכל טענה יש סיבה או דוגמה?', 'יש פסקת פתיחה, גוף וסיכום?', 'הזמנים של הפעלים נכונים לאורך כל הטקסט?'].forEach(function (t) { q.append(el('li', '', t)); });
    d.append(q);
    var s = el('details');
    s.append(el('summary', '', 'טקסט לדוגמה ברמה הזו'));
    task.sample.split('\n\n').forEach(function (p) { s.append(en('div', 'exam-sample', p)); });
    d.append(s, el('div', 'exam-note', 'האפליקציה לא נותנת ציון לכתיבה. מאל״ו לא פירט בדף ההנחיות כמה מילים צריך, והטווח כאן הוא לתרגול.'));
    return d;
  }
  function writing() {
    var saved = read(DRAFT_KEY);
    var all = ctx.bank().writing;
    var task = (saved && saved.text && all.find(function (w) { return w.id === saved.id; })) || B.pickFresh('writing', all, 1)[0];
    var c = box();
    ctx.progress(1, 1);
    var clock = el('div', 'exam-note');
    var round = B.loadRound('new:writing');
    var since = round && round.id === task.id ? round.since : 0;
    function keep() { B.saveRound('new:writing', { id: task.id, since: since }); }
    var w = writingBox(task, saved && saved.id === task.id ? saved.text : '', function (t) { write(DRAFT_KEY, { id: task.id, text: t }); keep(); });
    function tick() {
      var left = AM.remainingSec({ durationSec: B.WRITING.minutes * 60 }, since, Date.now());
      clock.textContent = left ? 'נשארו ' + AM.formatClock(left) : 'עברו 12 דקות, כמו במבחן. אפשר לסיים את המשפט ולבדוק.';
    }
    var startClock = button('להתחיל שעון של 12 דקות', function () { since = Date.now(); keep(); runClock(); });
    function runClock() { startClock.remove(); tick(); timer = setInterval(tick, 1000); }
    var done = button('סיימתי, לבדוק', function () {
      if (!w.area.value.trim()) { w.area.focus(); return; }
      stop();
      B.markSeen('writing', task.id);
      write(DRAFT_KEY, null);
      B.dropRound('new:writing');
      w.area.readOnly = true;
      actions.replaceChildren(button('נושא חדש', function () { start(ctx, 'new', 'writing'); }, true));
      var f = writingFeedback(task, w.area.value);
      c.append(f);
      f.scrollIntoView({ block: 'start' });
    }, true);
    var actions = row([done, startClock]);
    c.append(clock, w.el, actions);
    if (since) runClock();
  }

  // ---------- Full timed exam ----------
  function examIntro() {
    var c = box();
    ctx.progress(0, 0);
    ctx.bar('', '');
    var d = el('div', 'exam-end');
    d.append(el('h2', 'hero', 'סימולציה מלאה'));
    d.append(el('div', '', 'אותם פרקים, אותו מספר שאלות ואותו זמן כמו באמירנט. קצת פחות מ-50 דקות.'));
    function chapter(name, value) { var l = line(name, value); l.dataset.chapter = ''; d.append(l); }
    AM.SECTIONS.forEach(function (s, i) { chapter('פרק ' + (i + 1) + ': ' + AM.SECTION_NAMES_HE[s.type], s.count + ' שאלות, ' + s.minutes + ' דק׳'); });
    chapter('בסוף: פרקים ניסיוניים', 'שני פרקים קצרים, או כתיבה');
    var ul = el('ul');
    ['בתוך פרק אפשר לחזור לשאלות ולשנות תשובה. אחרי הפרק כבר לא.', 'עוברים לפרק הבא אחרי שענית על הכול, או כשהזמן נגמר.', 'אין הורדת נקודות על ניחוש, אז לא משאירים שאלה ריקה.',
      'הקושי של הפרק הבא נקבע לפי הפרק הקודם.', 'הפרקים הניסיוניים לא מורידים מהציון.'].forEach(function (t) { ul.append(el('li', '', t)); });
    d.append(ul);
    var sims = read(SIMS_KEY);
    if (Array.isArray(sims) && sims.length) {
      var last = sims[sims.length - 1];
      d.append(line('הסימולציה הקודמת', last.correct + ' מתוך ' + last.total));
    }
    var saved = B.loadRound('amirnet');
    var begin = button(saved ? 'סימולציה חדשה' : 'מתחילים', function () { runExam(); }, !saved);
    d.append(row(saved ? [button('להמשיך מפרק ' + saved.run.sections.length, function () { runExam(saved); }, true), begin] : [begin]), el('div', 'exam-note', 'המבנה לפי דף ההנחיות לנבחנים של מאל״ו, נקרא ב-30.12.2026. השאלות נכתבו לתרגול ואינן מהמבחן.'));
    c.append(d);
  }

  function runExam(saved) {
    var K = ctx.bank(), src = ctx.sources();
    var run = AM.createRun({
      cloze: K.cloze, restatement: src.restatements, reading: src.passages, lecture: K.lectures, continuation: K.continuations,
      word_formation: K.word_formation, grammar: K.grammar, writing: K.writing
    }, { pick: function (kind, items) { return B.pickFresh(kind, items); }, prepare: B.prepare });
    if (saved) Object.assign(run, saved.run);
    nextChapter(run, saved);
  }

  function nextChapter(run, saved) {
    stop();
    var sec = saved ? run.sections[run.sections.length - 1] : AM.nextSection(run);
    if (!sec) { B.dropRound('amirnet'); examEnd(run); return; }
    if (!saved) sec.given = [];
    var flagged = saved ? saved.flagged : {}, at = saved ? saved.at : 0, began = saved ? saved.began : Date.now(), over = false, waiting = 0;
    function keep() {
      if (over) return;
      B.saveRound('amirnet', { run: { layout: run.layout, level: run.level, used: run.used, sections: run.sections }, flagged: flagged, at: at, began: began });
    }
    function keepSoon() { clearTimeout(waiting); waiting = setTimeout(keep, 300); }
    if (sec.passage) B.markSeen('reading', sec.passage.id);

    function finish() {
      if (over) return;
      over = true;
      clearTimeout(waiting);
      var results = sec.questions.map(function (q, i) { return sec.type !== 'writing' && isRight(q, sec.given[i]); });
      AM.finishSection(run, results);
      sec.questions.forEach(function (q, i) {
        if (!sec.passage && !sec.clips) B.markSeen(sec.type, q.id);
      });
      nextChapter(run);
    }
    function tick() {
      var left = AM.remainingSec(sec, began, Date.now());
      ctx.bar('פרק ' + (sec.index + 1) + ' מתוך ' + run.layout.length + ': ' + sec.nameHe, AM.formatClock(left));
      if (left === 0) finish();
    }
    function answeredAll() { return sec.questions.every(function (_, i) { return !!sec.given[i]; }); }

    var c = box();
    doc.body.classList.add('is-exam');
    $('reading-passage-container').classList.toggle('hidden', !sec.passage);
    if (sec.passage) ctx.renderPassage(sec.passage);
    var clipBox = el('div'), nav = el('div', 'exam-nav'), body = el('div'), shownClip = null;
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', 'השאלות בפרק');
    var done = button('לפרק הבא', function () { if (answeredAll()) finish(); }, true);
    var hint = el('div', 'exam-note');
    if (sec.questions.length > 1) c.append(nav);
    c.append(clipBox, body, row([done]), hint);

    function paintNav() {
      nav.textContent = '';
      sec.questions.forEach(function (_, i) {
        var b = button(String(i + 1), function () { show(i); });
        b.dataset.done = String(!!sec.given[i]);
        b.dataset.flag = String(!!flagged[i]);
        if (i === at) b.setAttribute('aria-current', 'step');
        b.setAttribute('aria-label', 'שאלה ' + (i + 1) + (sec.given[i] ? ', נענתה' : ', עוד לא נענתה') + (flagged[i] ? ', מסומנת לחזרה' : ''));
        nav.append(b);
      });
      done.disabled = !answeredAll();
      done.textContent = sec.index + 1 < run.layout.length ? 'לפרק הבא' : 'לסיום ולתוצאות';
      keepSoon();
      hint.textContent = done.disabled ? 'הכפתור ייפתח אחרי תשובה על כל השאלות, או שהפרק יתחלף כשייגמר הזמן.' : '';
    }
    function show(i) {
      at = i;
      var q = sec.questions[i];
      body.textContent = '';
      ctx.progress(i + 1, sec.questions.length);
      var clip = sec.clips ? sec.clips[q.clip] : sec.type === 'continuation' ? q : null;
      if (clip && clip !== shownClip) {
        clipBox.textContent = '';
        showPlayer(clipBox, clip, sec.clips ? 'קטע ' + (q.clip + 1) + ' מתוך ' + sec.clips.length : 'קטע ' + (i + 1));
        shownClip = clip;
      }
      if (sec.type === 'writing') {
        body.append(writingBox(q, sec.given[0], function (t) { sec.given[0] = t.trim(); paintNav(); }).el);
      } else {
        var node = card(q);
        if (q.answers) {
          var input = typedInput(sec.given[i]);
          input.addEventListener('input', function () { sec.given[i] = input.value.trim(); paintNav(); });
          node.append(input);
        } else {
          node.append(optionButtons(q, sec.given[i], function (t, b, wrap) {
            sec.given[i] = t;
            wrap.querySelectorAll('button').forEach(function (x) { x.classList.toggle('selected', x === b); x.setAttribute('aria-pressed', String(x === b)); });
            paintNav();
          }));
        }
        body.append(node);
        var flag = button(flagged[i] ? 'הסרת הסימון' : 'סימון לחזרה', function () { flagged[i] = !flagged[i]; flag.textContent = flagged[i] ? 'הסרת הסימון' : 'סימון לחזרה'; paintNav(); });
        var prev = button('הקודמת', function () { show(i - 1); });
        var next = button('הבאה', function () { show(i + 1); });
        prev.disabled = i === 0;
        next.disabled = i === sec.questions.length - 1;
        body.append(row([prev, flag, next]));
      }
      paintNav();
      focusCard(body);
    }
    show(at);
    keep();
    tick();
    // The time of this chapter may have run out while the page was closed.
    if (over) return;
    timer = setInterval(tick, 500);
    top();
  }

  function examEnd(run) {
    var g = AM.summarizeRun(run);
    var est = B.estimate(g.answers, 1);
    var c = box();
    $('reading-passage-container').classList.add('hidden');
    ctx.bar('הסימולציה הסתיימה', '');
    ctx.progress(0, 0);
    var sims = read(SIMS_KEY);
    sims = Array.isArray(sims) ? sims : [];
    sims.push({ at: new Date().toISOString(), correct: g.correct, total: g.total, low: est.low, high: est.high });
    write(SIMS_KEY, sims.slice(-20));
    var d = el('div', 'exam-end');
    d.dataset.marks = marks([].concat.apply([], g.perSection.filter(function (s) { return !s.experimental; }).map(function (s) { return s.results; })));
    d.append(el('h2', '', g.correct + ' מתוך ' + g.total + ' נכונות'));
    d.append(el('div', 'exam-big', est.low + ' עד ' + est.high));
    d.append(el('div', 'exam-note', 'טווח משוער על הסולם של 50 עד 150, לפי התשובות ולפי הקושי של כל שאלה. ' + NOT_OFFICIAL));
    var essay = null, wrong = [];
    g.perSection.forEach(function (s) {
      if (s.type === 'writing') { essay = s; d.append(line('פרק ' + (s.index + 1) + ': ' + s.nameHe, B.wordCount(s.given[0]) + ' מילים')); return; }
      d.append(line('פרק ' + (s.index + 1) + ': ' + s.nameHe + (s.experimental ? ' (ניסיוני)' : ''), s.correct + ' מתוך ' + s.questions.length));
      s.questions.forEach(function (q, i) {
        if (!s.results[i]) wrong.push({ q: q, given: s.given[i] });
        // Saved only now, so no message about right or wrong shows up in the middle of the exam.
        if (s.given[i]) ctx.record(q, s.experimental ? 'new' : s.type, s.results[i], i);
      });
    });
    d.append(el('div', 'exam-note', 'הפרקים הניסיוניים לא נכנסו לטווח. במבחן עצמו תשובות נכונות בהם יכולות להוסיף נקודה או שתיים.'));
    d.append(row([button('סימולציה חדשה', function () { start(ctx, 'amirnet'); }, true)]));
    c.append(d, mistakes(wrong));
    if (essay && essay.given[0]) c.append(writingFeedback(essay.questions[0], essay.given[0]));
    top();
  }

  // ---------- Entry points for index.html ----------
  function handles(type, mode) { return type === 'amirnet' || (type === 'new' && mode !== 'grammar'); }
  // After a refresh the exam goes straight on, because its clock did not stop. Later the intro offers it.
  var backToExam = true;
  function start(context, type, mode) {
    ctx = context;
    stop();
    ctx.setScreen({ score: false, reset: false });
    $('quiz-next').classList.add('hidden');
    $('quiz-explanation').textContent = '';
    if (!ctx.bank()) { box().append(el('div', 'exam-note', ctx.failed() ? 'השאלות לא נטענו. בדקו את החיבור לאינטרנט ונסו שוב.' : 'טוען את השאלות…')); return; }
    if (type === 'amirnet') {
      var saved = backToExam && B.loadRound('amirnet');
      backToExam = false;
      if (saved) runExam(saved); else examIntro();
    }
    else if (mode === 'writing') writing();
    else practice(mode);
  }

  root.ShirAmiramExamUI = {
    handles: handles, start: start, stop: stop, pause: pause, glossary: glossary, longOptions: longOptions,
    summary: function (context, o) { ctx = context; practiceSummary(o); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
