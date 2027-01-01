// ShirAmiram: exam-level practice bank (pure logic, no DOM)
//
// The items live in data/exam/practice_bank.json. They were written for this app: they are practice
// items, not questions from the real exam. This module picks items the learner has not met yet, runs
// the placement test, checks typed answers and written texts, and gives a practice estimate.
//
// The estimate is this app's own: a three-parameter model with an assumed difficulty per level, centred
// on the average that NITE published for 2024 (mean 101, standard deviation 24.8). It is not an official score.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShirAmiramExamBank = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LEVELS = Object.freeze(['A_foundational', 'B_intermediate', 'C_advanced']);
  var DIFFICULTY = Object.freeze({ A_foundational: 80, B_intermediate: 105, C_advanced: 128 });
  var MEAN = 101, SD = 24.8, SLOPE = 14, GUESS = 0.25;
  var SEEN_KEY = 'shiramiram:seen:v1';
  var PLACEMENT_KEY = 'shiramiram:placement:v1';
  var MIN_ANSWERS = 10;
  var WRITING = Object.freeze({ min: 80, max: 150, minutes: 12 });

  function shuffle(list, random) {
    var out = (list || []).slice();
    var rnd = random || Math.random;
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  // ---------- Which items the learner has already met ----------
  function storageOf(storage) {
    if (storage !== undefined) return storage;
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
  }
  function readJSON(key, storage) {
    var s = storageOf(storage);
    if (!s) return null;
    try { return JSON.parse(s.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeJSON(key, value, storage) {
    var s = storageOf(storage);
    if (!s) return false;
    try { s.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function loadSeen(storage) {
    var v = readJSON(SEEN_KEY, storage);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function markSeen(kind, id, storage) {
    var seen = loadSeen(storage);
    var key = kind + ':' + id;
    seen[key] = (Number(seen[key]) || 0) + 1;
    writeJSON(SEEN_KEY, seen, storage);
    return seen;
  }
  /** The least met items first, in random order inside each group; n is optional. */
  function pickFresh(kind, pool, n, opts) {
    var o = opts || {};
    var seen = o.seen || loadSeen(o.storage);
    var ordered = shuffle(pool, o.random).map(function (item, i) {
      return { item: item, i: i, met: Number(seen[kind + ':' + (item && item.id)]) || 0 };
    }).sort(function (a, b) { return a.met - b.met || a.i - b.i; }).map(function (x) { return x.item; });
    return n == null ? ordered : ordered.slice(0, n);
  }
  function ofLevel(pool, level) {
    return (pool || []).filter(function (x) { return x && (x.level || x.difficulty) === level; });
  }

  // ---------- A round in progress: closing or refreshing the page brings the learner back to it ----------
  var ROUNDS_KEY = 'shiramiram:rounds:v1';
  var ROUND_MAX = 5;
  // A practice round waits a day. The exam clock runs while the page is closed, so an exam waits three hours.
  function roundHours(name) { return name === 'amirnet' ? 3 : 24; }
  function loadRounds(o) {
    var now = o.now || Date.now();
    var v = readJSON(ROUNDS_KEY, o.storage);
    var out = {};
    if (!v || typeof v !== 'object') return out;
    Object.keys(v).forEach(function (name) {
      var r = v[name];
      if (r && r.data && now - r.at < roundHours(name) * 3600000) out[name] = r;
    });
    return out;
  }
  function newestRounds(all) { return Object.keys(all).sort(function (a, b) { return all[b].at - all[a].at; }); }
  function saveRound(name, data, opts) {
    var o = opts || {};
    var all = loadRounds(o);
    all[name] = { at: o.now || Date.now(), data: data };
    newestRounds(all).slice(ROUND_MAX).forEach(function (old) { delete all[old]; });
    return writeJSON(ROUNDS_KEY, all, o.storage);
  }
  function loadRound(name, opts) { var r = loadRounds(opts || {})[name]; return r ? r.data : null; }
  function dropRound(name, opts) {
    var o = opts || {};
    var all = loadRounds(o);
    delete all[name];
    writeJSON(ROUNDS_KEY, all, o.storage);
  }
  /** Name of the round the learner was in last, or ''. */
  function latestRound(opts) { return newestRounds(loadRounds(opts || {}))[0] || ''; }

  var OLD_QUIZ_KEY = 'shiramiram-quiz-session-v1';
  /**
   * A quiz saved by the page of 30.12.2026 becomes a round here, once, so it is neither lost nor kept twice.
   * That page saved question texts and option numbers, so it needs the content questions. Its short quiz used
   * the same questions as the full one, so both continue as a warm-up round. Returns true when a round was made.
   */
  function adoptOldQuiz(questions, storage) {
    var s = storageOf(storage);
    var old = readJSON(OLD_QUIZ_KEY, s);
    if (!old || !questions || !questions.length) return false;
    try { s.removeItem(OLD_QUIZ_KEY); } catch (e) { return false; }
    var made = [old.active, 'full', 'quick'].map(function (mode) {
      var q = old[mode];
      if (!q || !Array.isArray(q.questions) || !q.answers || typeof q.answers !== 'object') return null;
      var items = [], given = [], at = -1;
      q.questions.forEach(function (text, i) {
        var item = questions.find(function (x) { return x.question === text; });
        var mark = q.answers[i];
        var picked = item && mark ? item.options[mark.opt] : null;
        // A question that was reworded since then is left out, with its mark.
        if (!item || (mark && (picked == null || (picked === item.answer) !== mark.right))) return;
        if (mark) given[items.length] = picked;
        if (i <= q.index) at = items.length;
        items.push(item);
      });
      var done = given.filter(function (x) { return x != null; }).length;
      return done && done < items.length ? { items: items, given: given, at: Math.max(at, 0), passage: '' } : null;
    }).find(Boolean);
    if (!made || loadRound('cloze:full', { storage: s })) return false;
    return saveRound('cloze:full', made, { storage: s });
  }

  // ---------- Practice estimate on the 50-150 scale ----------
  /** answers: [{ level, correct }]. Returns null below `min` answers. */
  function estimate(answers, min) {
    var list = (answers || []).filter(function (a) { return a && DIFFICULTY[a.level]; });
    if (list.length < (min == null ? MIN_ANSWERS : min)) return null;
    var sum = 0, m = 0, sq = 0;
    for (var x = 50; x <= 150; x += 1) {
      var w = Math.exp(-0.5 * Math.pow((x - MEAN) / SD, 2));
      for (var i = 0; i < list.length; i++) {
        var p = GUESS + (1 - GUESS) / (1 + Math.exp(-(x - DIFFICULTY[list[i].level]) / SLOPE));
        w *= list[i].correct ? p : 1 - p;
      }
      sum += w; m += w * x; sq += w * x * x;
    }
    var mean = m / sum;
    var sd = Math.sqrt(Math.max(0, sq / sum - mean * mean));
    var low = Math.max(50, Math.round((mean - sd) / 5) * 5);
    var high = Math.min(150, Math.round((mean + sd) / 5) * 5);
    return { score: Math.round(mean), low: low, high: Math.max(high, low + 5), n: list.length };
  }
  function levelForScore(score) {
    return score < 95 ? LEVELS[0] : score < 118 ? LEVELS[1] : LEVELS[2];
  }

  /**
   * Level of a stored attempt, from its card id (app.js quizCardKey). Easy song words, basic everyday words and the chapters
   * that hardly count in the real score return null, so they never move the estimate.
   */
  function levelOfCard(cardId, sources) {
    var s = sources || {};
    var id = String(cardId);
    var hit;
    function find(pool, key) { return (pool || []).find(function (x) { return x && String(x.id) === key; }); }
    if (/^\d+$/.test(id)) { hit = find(s.vocab, id); return hit && !hit.basic ? hit.level : null; }
    var cut = id.indexOf(':');
    var bank = id.slice(0, cut), key = id.slice(cut + 1);
    if (bank === 'cloze') { hit = find(s.cloze, key); return hit ? hit.level : null; }
    if (bank === 'restatement') { hit = find(s.restatements, key); return hit ? hit.difficulty : null; }
    if (bank === 'reading') { hit = find(s.passages, key.replace(/_q\d+$/, '')); return hit ? hit.level : null; }
    return null;
  }
  /** Estimate from the learner's last quiz answers (analytics state). */
  function estimateFromAttempts(attempts, sources) {
    var graded = (attempts || []).filter(function (a) { return a && a.mode === 'cloze'; }).map(function (a) {
      return { level: levelOfCard(a.cardId, sources), correct: a.correct === true };
    }).filter(function (a) { return a.level; }).slice(-60);
    return { result: estimate(graded), graded: graded.length, missing: Math.max(0, MIN_ANSWERS - graded.length) };
  }

  var LEVEL_HE = { A_foundational: 'רמה A', B_intermediate: 'רמה B', C_advanced: 'רמה C' };
  /** The dashboard's words for that estimate (fields of app.js amiramScoreView). */
  function estimateView(e) {
    if (!e.result) {
      return {
        score: '–', reportScore: 'עוד אין הערכה', cefr: '–', badge: 'עוד אין הערכה',
        description: e.missing === 1 ? 'עוד שאלה אחת ברמת המבחן, והטווח המשוער יופיע כאן.' : 'עוד ' + e.missing + ' שאלות ברמת המבחן, והטווח המשוער יופיע כאן.',
        confidence: e.graded ? 'נענו עד עכשיו: ' + e.graded : 'אפשר להתחיל במבחן הרמה, 12 שאלות.'
      };
    }
    var range = e.result.low + '–' + e.result.high;
    var level = LEVEL_HE[levelForScore(e.result.score)];
    return {
      score: range, reportScore: range, cefr: level, badge: level + ' באפליקציה',
      description: 'לא ציון רשמי. כל מוסד קובע בעצמו לאיזו רמה או לאיזה פטור הציון מתאים.',
      confidence: 'לפי ' + e.graded + ' התשובות האחרונות ורמת הקושי שלהן. ככל שעונים יותר, הטווח מצטמצם.'
    };
  }

  // ---------- Placement test: 12 questions, from easy to hard ----------
  function buildPlacement(sources, opts) {
    var o = opts || {};
    var out = [];
    LEVELS.forEach(function (level) {
      var cloze = pickFresh('cloze', ofLevel(sources.cloze, level), 3, o);
      var rest = pickFresh('restatement', ofLevel(sources.restatements, level), 1, o);
      cloze.forEach(function (q) { out.push(prepare(q, o.random)); });
      rest.forEach(function (q) { out.push(Object.assign({}, q, { options: shuffle(q.options, o.random) })); });
    });
    return out;
  }
  function gradePlacement(items, results) {
    var answers = items.map(function (q, i) { return { level: q.level || q.difficulty, correct: results[i] === true }; });
    var est = estimate(answers, 1);
    var perLevel = LEVELS.map(function (l) {
      var mine = answers.filter(function (a) { return a.level === l; });
      return { level: l, correct: mine.filter(function (a) { return a.correct; }).length, total: mine.length };
    });
    return { estimate: est, level: levelForScore(est ? est.score : MEAN), perLevel: perLevel };
  }
  function savePlacement(res, storage) {
    return writeJSON(PLACEMENT_KEY, { at: new Date().toISOString(), level: res.level, low: res.estimate.low, high: res.estimate.high }, storage);
  }
  function loadPlacement(storage) {
    var v = readJSON(PLACEMENT_KEY, storage);
    return v && LEVELS.indexOf(v.level) !== -1 ? v : null;
  }

  // ---------- Questions ----------
  /** A copy with shuffled options; Hebrew meanings stay with their word. */
  function prepare(q, random) {
    var order = shuffle(q.options.map(function (_, i) { return i; }), random);
    var copy = Object.assign({}, q, { options: order.map(function (i) { return q.options[i]; }) });
    if (q.options_he) copy.options_he = order.map(function (i) { return q.options_he[i]; });
    return copy;
  }

  function normalizeWord(text) {
    return String(text == null ? '' : text).trim().toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  }
  /** Typed answer: exact form needed, like in the exam. `close` marks a one-letter slip, to say so. */
  function checkTyped(q, typed) {
    var t = normalizeWord(typed);
    var right = q.answers.map(normalizeWord);
    if (!t) return { correct: false, empty: true, close: false };
    if (right.indexOf(t) !== -1) return { correct: true, empty: false, close: false };
    var close = right.some(function (r) { return distance(r, t) === 1; });
    return { correct: false, empty: false, close: close, sameAsBase: t === normalizeWord(q.base) };
  }
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var row = [], i, j;
    for (j = 0; j <= b.length; j++) row[j] = j;
    for (i = 1; i <= a.length; i++) {
      var prev = row[0]; row[0] = i;
      for (j = 1; j <= b.length; j++) {
        var keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  }

  // ---------- Listening ----------
  /** Turns cut into sentences, because long utterances stop in the middle in some browsers. */
  function speechParts(turns) {
    var out = [];
    (turns || []).forEach(function (t) {
      (String(t[1]).match(/[^.!?]+[.!?]+["']?|\S[^.!?]*$/g) || []).forEach(function (s) {
        if (s.trim()) out.push({ speaker: t[0], text: s.trim() });
      });
    });
    return out;
  }
  function wordCount(text) {
    var m = String(text || '').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
    return m ? m.length : 0;
  }
  function speechSeconds(turns) {
    return Math.round((turns || []).reduce(function (n, t) { return n + wordCount(t[1]); }, 0) / 2.4);
  }

  // ---------- Writing ----------
  var CONNECTORS = ['however', 'therefore', 'although', 'though', 'because', 'since', 'moreover', 'furthermore', 'in addition',
    'nevertheless', 'on the other hand', 'by contrast', 'in contrast', 'for example', 'for instance', 'as a result', 'consequently',
    'in conclusion', 'first', 'second', 'finally', 'while', 'whereas', 'despite', 'in spite of', 'instead', 'otherwise', 'unless',
    'in my opinion', 'in my view', 'for this reason', 'for these reasons', 'in other words', 'on the one hand', 'yet', 'still', 'also'];
  /** A technical check only: length, structure and typing. It does not judge ideas or give a score. */
  function analyzeWriting(text, vocab) {
    var raw = String(text || '');
    var words = wordCount(raw);
    var lower = ' ' + raw.toLowerCase().replace(/[^a-z'\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';
    var sentences = raw.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) || [];
    var notes = [];
    if (/(^|\s)i(?=\s|'|,|\.)/.test(raw)) notes.push('המילה I נכתבת תמיד באות גדולה.');
    if (/[,;.!?][A-Za-z]/.test(raw)) notes.push('חסר רווח אחרי סימן פיסוק.');
    if (sentences.some(function (s) { return /^[a-z]/.test(s.trim()); })) notes.push('יש משפט שמתחיל באות קטנה.');
    if (raw.trim() && !/[.!?]["']?\s*$/.test(raw)) notes.push('המשפט האחרון לא נגמר בנקודה.');
    if (/\b([a-z]+) \1\b/i.test(raw)) notes.push('יש מילה שכתובה פעמיים ברצף.');
    if (sentences.some(function (s) { return wordCount(s) > 35; })) notes.push('יש משפט ארוך מאוד. כדאי לחלק אותו לשניים.');
    return {
      words: words,
      paragraphs: raw.split(/\n\s*\n|\n/).filter(function (p) { return p.trim(); }).length,
      sentences: sentences.filter(function (s) { return wordCount(s) > 0; }).length,
      inRange: words >= WRITING.min && words <= WRITING.max,
      connectors: CONNECTORS.filter(function (c) { return lower.indexOf(' ' + c + ' ') !== -1; }),
      examWords: (vocab || []).filter(function (w) { return w && lower.indexOf(' ' + String(w.word).toLowerCase() + ' ') !== -1; }).map(function (w) { return w.word; }),
      notes: notes
    };
  }

  /** Every word the review pile may show beyond the 300: song words, and answers from the practice bank. */
  function reviewWords(songWords, cloze) {
    return (songWords || []).map(function (w) {
      return { word: w.word, hebrew_translation: w.translation || '', hebrew_definition: w.explanation || '', sample_sentence: w.example || w.sample_sentence || '' };
    }).concat((cloze || []).map(function (q) {
      return { word: q.answer.toLowerCase(), level: q.level, hebrew_translation: q.options_he[q.options.indexOf(q.answer)], hebrew_definition: q.explanation, sample_sentence: q.question.replace(/_{2,}/, q.answer) };
    }));
  }
  /** The word behind a stored quiz answer, or '' when the question was not about one word. */
  function wordOfCard(cardId, vocab, cloze) {
    var id = String(cardId);
    var hit;
    if (/^\d+$/.test(id)) hit = (vocab || []).find(function (w) { return String(w.id) === id; });
    else if (id.indexOf('word:') === 0) return id.slice(5);
    else if (id.indexOf('cloze:') === 0) hit = (cloze || []).find(function (q) { return q.id === id.slice(6); });
    return hit ? hit.word || hit.answer.toLowerCase() : '';
  }

  return {
    reviewWords: reviewWords, wordOfCard: wordOfCard,
    ROUNDS_KEY: ROUNDS_KEY, saveRound: saveRound, loadRound: loadRound, dropRound: dropRound, latestRound: latestRound, adoptOldQuiz: adoptOldQuiz,
    LEVELS: LEVELS, MIN_ANSWERS: MIN_ANSWERS, WRITING: WRITING, SEEN_KEY: SEEN_KEY, PLACEMENT_KEY: PLACEMENT_KEY,
    shuffle: shuffle, loadSeen: loadSeen, markSeen: markSeen, pickFresh: pickFresh, ofLevel: ofLevel,
    estimate: estimate, levelForScore: levelForScore, levelOfCard: levelOfCard, estimateFromAttempts: estimateFromAttempts, estimateView: estimateView, LEVEL_HE: LEVEL_HE,
    buildPlacement: buildPlacement, gradePlacement: gradePlacement, savePlacement: savePlacement, loadPlacement: loadPlacement,
    prepare: prepare, checkTyped: checkTyped, speechParts: speechParts, speechSeconds: speechSeconds,
    wordCount: wordCount, analyzeWriting: analyzeWriting
  };
}));
