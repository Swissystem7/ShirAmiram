// ShirAmiram — Timed Amirnet practice simulation (pure logic, no DOM)
//
// Chapter layout follows NITE's Amirnet presentation: sentence completion
// 4 questions / 4 minutes, reading passage 5 questions / 15 minutes,
// restatement 3 questions / 6 minutes. Each chapter has its own clock:
// finishing a chapter early does not add time to later chapters.
// After them come the experimental chapters: two of four types (lecture or
// conversation 7 minutes, text continuation 4, word formation 3, grammar in
// context 4), or one writing task of 12 minutes. They never lower the score.
// Layout read on nite.org.il (Guidelines for Examinees) on 30.12.2026.
// The score here is a local practice estimate, NOT official Amirnet scoring
// or an exemption decision.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShirAmiramAmirnet = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SECTIONS = Object.freeze([
    Object.freeze({ type: 'cloze', count: 4, minutes: 4 }),
    Object.freeze({ type: 'cloze', count: 4, minutes: 4 }),
    Object.freeze({ type: 'reading', count: 5, minutes: 15 }),
    Object.freeze({ type: 'restatement', count: 3, minutes: 6 }),
    Object.freeze({ type: 'restatement', count: 3, minutes: 6 }),
    Object.freeze({ type: 'cloze', count: 4, minutes: 4 })
  ]);

  var SECTION_NAMES_HE = Object.freeze({
    cloze: 'השלמת משפטים',
    reading: 'הבנת הנקרא',
    restatement: 'ניסוח מחדש',
    lecture: 'הרצאה או שיחה',
    continuation: 'המשך טקסט מושמע',
    word_formation: 'יצירת מילה',
    grammar: 'דקדוק בהקשר',
    writing: 'מטלת כתיבה'
  });

  var EXPERIMENTAL = Object.freeze({
    lecture: Object.freeze({ type: 'lecture', count: 5, minutes: 7 }),
    continuation: Object.freeze({ type: 'continuation', count: 4, minutes: 4 }),
    word_formation: Object.freeze({ type: 'word_formation', count: 4, minutes: 3 }),
    grammar: Object.freeze({ type: 'grammar', count: 4, minutes: 4 }),
    writing: Object.freeze({ type: 'writing', count: 1, minutes: 12 })
  });
  var LEVELS = ['A_foundational', 'B_intermediate', 'C_advanced'];

  function checkRandom(random) {
    var r = random();
    if (typeof r !== 'number' || !Number.isFinite(r) || r < 0 || r >= 1) {
      throw new RangeError('random() must return a number in [0, 1)');
    }
    return r;
  }

  /** Shuffled copy of arr (Fisher-Yates); arr itself is not changed. */
  function shuffled(arr, random) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(checkRandom(random) * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  /**
   * Build a timed exam.
   * pools: { cloze: [items], restatement: [items], reading: [passages] }
   *   A passage needs a questions array with at least 5 questions.
   * opts: { random = Math.random, mapCloze(item) -> question, sections = SECTIONS }
   * Returns { sections: [{ index, type, nameHe, minutes, durationSec, start,
   *   questions, passage }], questions (flat), totalMinutes }.
   * Throws RangeError when a pool is too small. Questions never repeat.
   */
  function buildExam(pools, opts) {
    var p = pools || {};
    var o = opts || {};
    var random = o.random || Math.random;
    if (typeof random !== 'function') throw new TypeError('opts.random must be a function');
    var layout = o.sections || SECTIONS;
    var need = { cloze: 0, restatement: 0, reading: 0 };
    layout.forEach(function (s) {
      if (!Object.prototype.hasOwnProperty.call(need, s.type)) {
        throw new RangeError('unknown section type: ' + s.type);
      }
      need[s.type] += s.type === 'reading' ? 1 : s.count;
    });

    var cloze = shuffled(Array.isArray(p.cloze) ? p.cloze : [], random);
    var rest = shuffled(Array.isArray(p.restatement) ? p.restatement : [], random);
    var passages = shuffled((Array.isArray(p.reading) ? p.reading : []).filter(function (x) {
      return x && Array.isArray(x.questions);
    }), random);
    if (cloze.length < need.cloze) throw new RangeError('cloze pool has ' + cloze.length + ', needs ' + need.cloze);
    if (rest.length < need.restatement) throw new RangeError('restatement pool has ' + rest.length + ', needs ' + need.restatement);

    var used = { cloze: 0, restatement: 0, reading: 0 };
    var flat = [];
    var sections = layout.map(function (s, index) {
      var questions;
      var passage = null;
      if (s.type === 'reading') {
        var fit = passages.slice(used.reading).filter(function (x) { return x.questions.length >= s.count; });
        if (!fit.length) throw new RangeError('no reading passage with ' + s.count + ' questions left');
        passage = fit[0];
        used.reading = passages.indexOf(passage) + 1;
        questions = passage.questions.slice(0, s.count);
      } else if (s.type === 'cloze') {
        questions = cloze.slice(used.cloze, used.cloze + s.count);
        used.cloze += s.count;
        if (typeof o.mapCloze === 'function') questions = questions.map(o.mapCloze);
      } else {
        // The restatement bank lists the right option first, so shuffle a copy of the options.
        questions = rest.slice(used.restatement, used.restatement + s.count).map(function (q) {
          return q && Array.isArray(q.options) ? Object.assign({}, q, { options: shuffled(q.options, random) }) : q;
        });
        used.restatement += s.count;
      }
      var section = {
        index: index,
        type: s.type,
        nameHe: SECTION_NAMES_HE[s.type],
        minutes: s.minutes,
        durationSec: s.minutes * 60,
        start: flat.length,
        questions: questions,
        passage: passage
      };
      flat.push.apply(flat, questions);
      return section;
    });
    return {
      sections: sections,
      questions: flat,
      totalMinutes: layout.reduce(function (n, s) { return n + s.minutes; }, 0)
    };
  }

  /** Index of the section that holds flat question index i, or -1. */
  function sectionIndexOf(exam, i) {
    for (var k = exam.sections.length - 1; k >= 0; k--) {
      var s = exam.sections[k];
      if (i >= s.start && i < s.start + s.questions.length) return k;
    }
    return -1;
  }

  /** Seconds left in a section that started at startedAtMs (never below 0). */
  function remainingSec(section, startedAtMs, nowMs) {
    var used = Math.floor(Math.max(0, nowMs - startedAtMs) / 1000);
    return Math.max(0, section.durationSec - used);
  }

  /** 125 -> "2:05" */
  function formatClock(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  /**
   * Grade by section. results[i] === true means flat question i was right;
   * anything else (wrong, unanswered, time ran out) counts as wrong.
   */
  function grade(exam, results) {
    var res = Array.isArray(results) ? results : [];
    var correct = 0;
    var perSection = exam.sections.map(function (s) {
      var ok = 0;
      for (var i = s.start; i < s.start + s.questions.length; i++) if (res[i] === true) ok++;
      correct += ok;
      return { type: s.type, nameHe: s.nameHe, correct: ok, total: s.questions.length };
    });
    var total = exam.questions.length;
    return {
      perSection: perSection,
      correct: correct,
      total: total,
      practiceScore: total ? Math.round(50 + (correct / total) * 100) : 50
    };
  }

  // ---------- Full exam: 7 or 8 chapters, each one built after the chapter before it ----------

  /** Two chapters of the four short types (the same type may come twice), or one writing task. */
  function drawExperimental(random) {
    var rnd = random || Math.random;
    if (checkRandom(rnd) < 0.2) return [EXPERIMENTAL.writing];
    var types = ['lecture', 'continuation', 'word_formation', 'grammar'];
    return [0, 1].map(function () { return EXPERIMENTAL[types[Math.floor(checkRandom(rnd) * types.length)]]; });
  }

  /**
   * pools: { cloze, restatement, reading, lecture, continuation, word_formation, grammar, writing }.
   * opts: { random, pick(kind, items) -> items in the order to use them, prepare(question) }.
   */
  function createRun(pools, opts) {
    var o = opts || {};
    var random = o.random || Math.random;
    return {
      pools: pools || {},
      random: random,
      pick: o.pick || function (kind, items) { return shuffled(items, random); },
      prepare: o.prepare || function (q) { return q; },
      layout: SECTIONS.concat(o.experimental || drawExperimental(random)),
      level: LEVELS[1],
      used: {},
      sections: []
    };
  }

  function takeFor(run, type, count) {
    var used = run.used[type] || (run.used[type] = []);
    var free = (run.pools[type] || []).filter(function (x) { return x && used.indexOf(x.id) === -1; });
    var at = LEVELS.indexOf(run.level);
    var out = [];
    // The learner's level first, then the nearest levels.
    LEVELS.slice().sort(function (a, b) {
      return Math.abs(LEVELS.indexOf(a) - at) - Math.abs(LEVELS.indexOf(b) - at);
    }).forEach(function (level) {
      if (out.length >= count) return;
      out = out.concat(run.pick(type, free.filter(function (x) { return (x.level || x.difficulty) === level; })).slice(0, count - out.length));
    });
    if (out.length < count) throw new RangeError(type + ' pool has ' + out.length + ' items left, needs ' + count);
    out.forEach(function (x) { used.push(x.id); });
    return out;
  }

  /** Builds the next chapter at the learner's current level, or returns null after the last one. */
  function nextSection(run) {
    var index = run.sections.length;
    var plan = run.layout[index];
    if (!plan) return null;
    var section = {
      index: index, type: plan.type, nameHe: SECTION_NAMES_HE[plan.type], minutes: plan.minutes,
      durationSec: plan.minutes * 60, experimental: index >= SECTIONS.length, level: run.level,
      passage: null, clips: null, questions: []
    };
    if (plan.type === 'reading') {
      section.passage = takeFor(run, 'reading', 1)[0];
      section.questions = section.passage.questions.slice(0, plan.count);
    } else if (plan.type === 'lecture') {
      section.clips = takeFor(run, 'lecture', 1)[0].clips;
      section.clips.forEach(function (clip, c) {
        clip.questions.forEach(function (q) { section.questions.push(Object.assign({ clip: c }, run.prepare(q))); });
      });
    } else if (plan.type === 'restatement') {
      section.questions = takeFor(run, 'restatement', plan.count).map(function (q) {
        return Object.assign({}, q, { options: shuffled(q.options, run.random) });
      });
    } else {
      section.questions = takeFor(run, plan.type, plan.count).map(function (q) {
        return Array.isArray(q.options) ? run.prepare(q) : q;
      });
    }
    run.sections.push(section);
    return section;
  }

  /** results[i] === true means question i was right. The next chapter gets harder or easier by it. */
  function finishSection(run, results) {
    var section = run.sections[run.sections.length - 1];
    section.results = section.questions.map(function (_, i) { return !!(results && results[i] === true); });
    section.correct = section.results.filter(Boolean).length;
    if (section.experimental) return section;
    var share = section.correct / section.questions.length;
    var at = LEVELS.indexOf(run.level);
    if (share >= 0.75) at = Math.min(LEVELS.length - 1, at + 1);
    else if (share < 0.5) at = Math.max(0, at - 1);
    run.level = LEVELS[at];
    return section;
  }

  /** What the end screen needs. `answers` feeds the practice estimate: core chapters only. */
  function summarizeRun(run) {
    var core = run.sections.filter(function (s) { return !s.experimental && s.results; });
    var answers = [];
    core.forEach(function (s) {
      s.questions.forEach(function (q, i) {
        answers.push({ level: s.passage ? s.passage.level : (q.level || q.difficulty), correct: s.results[i] });
      });
    });
    return {
      correct: answers.filter(function (a) { return a.correct; }).length,
      total: answers.length,
      answers: answers,
      perSection: run.sections.filter(function (s) { return s.results; })
    };
  }

  return {
    SECTIONS: SECTIONS,
    EXPERIMENTAL: EXPERIMENTAL,
    drawExperimental: drawExperimental,
    createRun: createRun,
    nextSection: nextSection,
    finishSection: finishSection,
    summarizeRun: summarizeRun,
    SECTION_NAMES_HE: SECTION_NAMES_HE,
    buildExam: buildExam,
    sectionIndexOf: sectionIndexOf,
    remainingSec: remainingSec,
    formatClock: formatClock,
    grade: grade
  };
}));
