// The song swipe deck: which songs the learner marked, and the order the deck deals them.
// "כאילו יודע" — the deck re-sorts itself from the swipe history: songs marked "not yet"
// come back first and more often, songs marked "known" leave until their mark expires.
// Client-side only: one localStorage key, no server, no network.
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShirAmiramDeck = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const KEY = 'shiramiram-deck-v1';
  // A song marked known returns to the deck after 30 days: long enough to clear a
  // learning cycle of new songs, short enough that real forgetting is caught and
  // re-checked instead of becoming "forgotten forever".
  const KNOWN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

  function emptyState() { return {}; }

  function cleanEntry(e) {
    if (!e || (e.s !== 'known' && e.s !== 'learning')) return null;
    return { s: e.s, left: Math.max(0, Math.floor(Number(e.left) || 0)), at: Math.max(0, Number(e.at) || 0) };
  }

  function loadState(storage) {
    try {
      const raw = storage && storage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== 'object') return emptyState();
      const out = {};
      for (const id of Object.keys(parsed)) {
        const e = cleanEntry(parsed[id]);
        if (e) out[id] = e;
      }
      return out;
    } catch (e) {
      return emptyState();
    }
  }

  function saveState(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state || {})); return true; } catch (e) { return false; }
  }

  function isKnownActive(entry, now) {
    return !!entry && entry.s === 'known' && now - entry.at < KNOWN_TTL_MS;
  }

  // Deal order: still-learning first (most "not yet" first, then least recently touched),
  // then songs never rated, then known songs whose mark expired (longest ago first).
  // Songs inside their known window are not dealt at all.
  function buildQueue(songs, state, now) {
    const learning = [], fresh = [], expired = [];
    for (const song of songs || []) {
      const e = state[song.id];
      if (!e) { fresh.push(song.id); continue; }
      if (e.s === 'learning') learning.push({ id: song.id, left: e.left, at: e.at });
      else if (!isKnownActive(e, now)) expired.push({ id: song.id, at: e.at });
    }
    learning.sort((a, b) => (b.left - a.left) || (a.at - b.at));
    expired.sort((a, b) => a.at - b.at);
    return learning.map((x) => x.id).concat(fresh, expired.map((x) => x.id));
  }

  // Both marks return the previous entry (or null) so the caller can undo exactly.
  function markKnown(state, id, now) {
    const prev = state[id] ? { ...state[id] } : null;
    state[id] = { s: 'known', left: prev ? prev.left : 0, at: now };
    return prev;
  }

  function markLearning(state, id, now) {
    const prev = state[id] ? { ...state[id] } : null;
    state[id] = { s: 'learning', left: (prev ? prev.left : 0) + 1, at: now };
    return prev;
  }

  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

  // Tracking board + score, derived only from the deck state: a song counts
  // as known while its 30-day stamp is active; learning is any song marked
  // "not yet" that is not currently known; everything else is new or due back.
  // Score: 10 per known song, 2 per learning song (effort counts, mastery
  // counts more). masteryPct is the share of the library currently known.
  function summarize(songs, state, now) {
    let known = 0;
    let learning = 0;
    let expiringSoon = 0;
    (songs || []).forEach((song) => {
      const e = state[song.id];
      if (!e) return;
      if (e.s === 'known' && now - e.at < KNOWN_TTL_MS) {
        known++;
        if (KNOWN_TTL_MS - (now - e.at) < WEEK_MS) expiringSoon++;
      } else if (e.s === 'learning') {
        learning++;
      }
    });
    const total = (songs || []).length;
    return {
      total,
      known,
      learning,
      fresh: total - known - learning,
      expiringSoon,
      score: known * 10 + learning * 2,
      masteryPct: total ? Math.round((known / total) * 100) : 0
    };
  }

  function restore(state, id, prev) {
    if (prev) state[id] = { ...prev };
    else delete state[id];
  }

  return { KEY, KNOWN_TTL_MS, emptyState, loadState, saveState, isKnownActive, buildQueue, markKnown, markLearning, restore, summarize };
});
