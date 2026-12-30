// ShirAmiram — Spaced Repetition Flashcards (Leitner SRS Engine)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShirAmiramSRS = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STORAGE_KEY = 'shiramiram:srs:v1';
  const DAY_MS = 24 * 60 * 60 * 1000;

  const BOX_INTERVALS_DAYS = {
    1: 0,
    2: 1,
    3: 3,
    4: 7,
    5: 14,
    6: 30
  };
  const MAX_BOX = 6;

  /**
   * Initialize progress record for a new word.
   * @param {string|number} wordId
   * @param {Date} [now]
   * @returns {Object}
   */
  function initProgress(wordId, now = new Date()) {
    const nowDate = now instanceof Date ? now : new Date(now);
    return {
      wordId: String(wordId),
      box: 1,
      dueAt: nowDate.toISOString(),
      reviewCount: 0,
      correctCount: 0,
      lastReviewedAt: null,
      lastResult: null
    };
  }

  /**
   * Pure state transition for Leitner SRS based on review response.
   * @param {Object} current
   * @param {'again'|'hard'|'good'|'easy'} result
   * @param {Date} [now]
   * @returns {Object} Updated progress record
   */
  function calculateNextState(current, result, now = new Date()) {
    const nowDate = now instanceof Date ? now : new Date(now);
    const prev = current || initProgress(current?.wordId || 'unknown', nowDate);
    const curBox = Math.max(1, Math.min(MAX_BOX, prev.box || 1));
    let nextBox = curBox;
    let intervalDays = 0;

    switch (result) {
      case 'again':
        nextBox = 1;
        intervalDays = BOX_INTERVALS_DAYS[1];
        break;
      case 'hard':
        nextBox = curBox;
        intervalDays = Math.max(1, Math.floor((BOX_INTERVALS_DAYS[curBox] || 1) / 2));
        break;
      case 'good':
        nextBox = Math.min(MAX_BOX, curBox + 1);
        intervalDays = BOX_INTERVALS_DAYS[nextBox];
        break;
      case 'easy':
        nextBox = Math.min(MAX_BOX, curBox + 2);
        intervalDays = BOX_INTERVALS_DAYS[nextBox];
        break;
      default:
        nextBox = curBox;
        intervalDays = BOX_INTERVALS_DAYS[curBox];
        break;
    }

    const nextDue = new Date(nowDate.getTime() + intervalDays * DAY_MS);
    const isCorrect = result === 'good' || result === 'easy';

    return {
      wordId: String(prev.wordId),
      box: nextBox,
      dueAt: nextDue.toISOString(),
      reviewCount: (prev.reviewCount || 0) + 1,
      correctCount: (prev.correctCount || 0) + (isCorrect ? 1 : 0),
      lastReviewedAt: nowDate.toISOString(),
      lastResult: result
    };
  }

  /**
   * Build a flashcard study session prioritizing overdue cards then new cards.
   * @param {Array} allWords List of vocabulary objects
   * @param {Object} progressMap Map of wordId -> FlashcardProgress
   * @param {Object} [options]
   * @returns {Array} Selected cards for the session
   */
  function createSession(allWords, progressMap = {}, options = {}) {
    if (!Array.isArray(allWords) || allWords.length === 0) return [];

    const now = options.now ? new Date(options.now) : new Date();
    const batchSize = options.batchSize || 15;
    const levelFilter = options.level; // 'A', 'B', 'C', or undefined

    let pool = allWords.slice();
    if (levelFilter) {
      const code = levelFilter.replace('level_', '').replace('_foundational', '').replace('_intermediate', '').replace('_advanced', '').toUpperCase();
      pool = pool.filter(w => {
        const lvl = (w.level || w.difficulty || '').toUpperCase();
        return lvl.startsWith(code) || lvl.includes(code);
      });
    }

    const dueCards = [];
    const newCards = [];

    pool.forEach(item => {
      const key = String(item.id || item.word);
      const prog = progressMap[key];
      if (!prog) {
        newCards.push(item);
      } else {
        const dueDate = new Date(prog.dueAt || 0);
        if (dueDate <= now) {
          dueCards.push(item);
        }
      }
    });

    // Prioritize due cards first, then fill up to batchSize with new cards
    const remainingSlots = Math.max(0, batchSize - dueCards.length);
    const selectedNew = newCards.slice(0, remainingSlots);

    const sessionList = [...dueCards.slice(0, batchSize), ...selectedNew];
    return sessionList.slice(0, batchSize);
  }

  function resolveStorage(storage) {
    if (storage !== undefined) return storage;
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Load SRS state from storage safely.
   */
  function loadState(storage) {
    const store = resolveStorage(storage);
    if (!store) return { version: 1, cards: {}, dailyStats: {} };
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return { version: 1, cards: {}, dailyStats: {} };
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          version: parsed.version || 1,
          cards: parsed.cards || {},
          dailyStats: parsed.dailyStats || {}
        };
      }
    } catch (e) {
      console.warn('Failed to parse SRS state from storage, resetting clean state', e);
    }
    return { version: 1, cards: {}, dailyStats: {} };
  }

  /**
   * Save SRS state to storage safely.
   */
  function saveState(state, storage) {
    const store = resolveStorage(storage);
    if (!store) return false;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('Failed to save SRS state to storage', e);
      return false;
    }
  }

  /**
   * Process a card review response, update card state in state object and record daily stats.
   * @param {Object} state Current SRS state object
   * @param {string|number} wordId
   * @param {'again'|'hard'|'good'|'easy'} result
   * @param {Date} [now]
   * @returns {Object} Updated state object
   */
  function recordReview(state, wordId, result, now = new Date()) {
    const nowDate = now instanceof Date ? now : new Date(now);
    const key = String(wordId);
    const currentState = state && state.cards ? state.cards[key] : null;
    const nextCardState = calculateNextState(currentState || initProgress(key, nowDate), result, nowDate);

    const dateKey = nowDate.toISOString().slice(0, 10);
    const prevStats = (state && state.dailyStats && state.dailyStats[dateKey]) || {
      reviewedCount: 0,
      correctCount: 0,
      againCount: 0,
      hardCount: 0,
      goodCount: 0,
      easyCount: 0
    };

    const isCorrect = result === 'good' || result === 'easy';
    const updatedStats = {
      reviewedCount: prevStats.reviewedCount + 1,
      correctCount: prevStats.correctCount + (isCorrect ? 1 : 0),
      againCount: prevStats.againCount + (result === 'again' ? 1 : 0),
      hardCount: prevStats.hardCount + (result === 'hard' ? 1 : 0),
      goodCount: prevStats.goodCount + (result === 'good' ? 1 : 0),
      easyCount: prevStats.easyCount + (result === 'easy' ? 1 : 0)
    };

    return {
      version: (state && state.version) || 1,
      cards: {
        ...(state && state.cards ? state.cards : {}),
        [key]: nextCardState
      },
      dailyStats: {
        ...(state && state.dailyStats ? state.dailyStats : {}),
        [dateKey]: updatedStats
      }
    };
  }

  // ---------- One card per word, wherever the learner met it ----------
  /** Words of the 300 keep their id; song words and practice-bank words are kept by the word itself. */
  function cardKey(word, vocab) {
    const w = String(word || '').trim().toLowerCase();
    const hit = (Array.isArray(vocab) ? vocab : []).find((v) => v && String(v.word).toLowerCase() === w);
    return hit && hit.id != null ? String(hit.id) : w;
  }

  /** Earlier versions saved a song word of the 300 under its text, where the flashcards never found it. */
  function tidyKeys(state, vocab) {
    const cards = {};
    Object.keys((state && state.cards) || {}).forEach((key) => {
      const next = /^\d+$/.test(key) ? key : cardKey(key, vocab);
      if (!cards[next] || key === next) cards[next] = Object.assign({}, state.cards[key], { wordId: next });
    });
    return Object.assign({}, state, { cards });
  }

  /** Puts a word in the review pile, due now. A word already there keeps its place unless it was missed. */
  function queueWord(state, key, opts = {}) {
    const now = opts.now ? new Date(opts.now) : new Date();
    const old = state.cards[key];
    const card = old && !opts.missed ? old : Object.assign({}, old || initProgress(key, now), { box: 1, dueAt: now.toISOString() });
    return Object.assign({}, state, { cards: Object.assign({}, state.cards, { [key]: card }) });
  }

  /** The 300 words, the learner's own level first, plus the extra words that are already in the pile. */
  function reviewPool(vocab, extras, cards, firstLevel) {
    const words = (vocab || []).slice();
    if (firstLevel) words.sort((a, b) => (b.level === firstLevel) - (a.level === firstLevel));
    const taken = {};
    const more = (extras || []).filter((w) => {
      const key = cardKey(w.word, vocab);
      if (/^\d+$/.test(key) || taken[key] || !(cards || {})[key]) return false;
      taken[key] = true;
      return true;
    }).map((w) => Object.assign({}, w, { id: cardKey(w.word, vocab) }));
    return more.concat(words);
  }

  return {
    cardKey,
    tidyKeys,
    queueWord,
    reviewPool,
    STORAGE_KEY,
    MAX_BOX,
    BOX_INTERVALS_DAYS,
    initProgress,
    calculateNextState,
    createSession,
    loadState,
    saveState,
    recordReview
  };
}));
