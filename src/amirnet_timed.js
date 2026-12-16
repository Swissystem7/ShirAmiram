// ShirAmiram — Timed Amirnet practice simulation (pure logic, no DOM)
//
// Chapter layout follows NITE's Amirnet presentation: sentence completion
// 4 questions / 4 minutes, reading passage 5 questions / 15 minutes,
// restatement 3 questions / 6 minutes. Each chapter has its own clock:
// finishing a chapter early does not add time to later chapters.
// The newer chapter types (listening, grammar in context, word creation,
// writing) are not part of this practice mode. The score here is a local
// practice estimate, NOT official Amirnet scoring or an exemption decision.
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
    restatement: 'ניסוח מחדש'
  });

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

  return {
    SECTIONS: SECTIONS,
    SECTION_NAMES_HE: SECTION_NAMES_HE,
    buildExam: buildExam,
    sectionIndexOf: sectionIndexOf,
    remainingSec: remainingSec,
    formatClock: formatClock,
    grade: grade
  };
}));
