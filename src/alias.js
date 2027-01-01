// ShirAmiram alias game: the word pool from data/alias-words.json, dealt
// through the deck (src/deck.js, key shiramiram-deck-v1).
//
// Stage 0 — the swipe cards — IS the deck: a right swipe writes markKnown
// and a left swipe writes markLearning, by the deck's own rules. This is
// deliberately unlike the three games (fill-line, race, duel) and unlike
// this game's later stages, which write markLearning only: "known" is a
// stage-0 decision, never a game reward.
(function (root, factory) {
  let deck = root && root.ShirAmiramDeck;
  if (!deck && typeof require === 'function') {
    try { deck = require('./deck.js'); } catch (e) { deck = null; }
  }
  const api = factory(deck);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ShirAmiramAlias = api;
})(typeof self !== 'undefined' ? self : this, function (Deck) {
  'use strict';

  // One data row, normalized to the game's field names. The data file
  // (data/alias-words.json) carries: word, he, songId, emoji[], variants[],
  // parts[] (word-part strings, empty when the word does not split).
  function normalizeRow(r) {
    return {
      word: r.word,
      he: r.he,
      songId: r.songId,
      pictograms: r.emoji || [],
      forms: r.variants || [],
      parts: r.parts && r.parts.length ? r.parts : null,
    };
  }

  // Stage 0 is the deck itself: 'know' is markKnown, 'miss' is
  // markLearning — exactly the deck's rules, including the return of the
  // previous entry so undo restores it precisely.
  function stage0Swipe(D, state, songId, dir, now) {
    if (dir === 'know') return D.markKnown(state, songId, now);
    return D.markLearning(state, songId, now);
  }

  // Deal rounds from the word rows, in the deck's own queue order (learning
  // first, then fresh, then expired-known). level 'easy' keeps only rows
  // that carry pictograms. One word per song per pass, cycling the queue
  // until count is reached or the pool runs out.
  function buildRounds(rows, songsById, state, count, now, rng, level) {
    if (!Deck) throw new Error('deck module required');
    const songs = Object.values(songsById || {});
    const queue = Deck.buildQueue(songs, state, now);
    const bySong = new Map();
    for (const r of rows || []) {
      const row = normalizeRow(r);
      if (level === 'easy' && !row.pictograms.length) continue;
      if (!bySong.has(row.songId)) bySong.set(row.songId, []);
      bySong.get(row.songId).push(row);
    }
    const rounds = [];
    const used = new Set();
    const cursor = new Map();
    while (rounds.length < count) {
      let progressed = false;
      for (const entry of queue) {
        if (rounds.length >= count) break;
        const songId = entry && typeof entry === 'object' ? entry.id : entry;
        const list = bySong.get(songId) || bySong.get(String(songId)) || [];
        const start = cursor.get(songId) || 0;
        for (let k = 0; k < list.length; k++) {
          const idx = (start + k) % list.length;
          const row = list[idx];
          const key = songId + '|' + row.word;
          if (used.has(key)) continue;
          used.add(key);
          cursor.set(songId, idx + 1);
          const meta = songsById[songId] || songsById[String(songId)] || {};
          rounds.push({
            songId: row.songId,
            word: row.word,
            he: row.he,
            example: row.example || '',
            title: meta.title || '',
            artist: meta.artist || '',
            youtubeId: meta.youtubeId || '',
            pictograms: row.pictograms,
            parts: row.parts,
            forms: row.forms,
          });
          progressed = true;
          break;
        }
      }
      if (!progressed) break;
    }
    return rounds;
  }

  return { normalizeRow, stage0Swipe, buildRounds };
});
