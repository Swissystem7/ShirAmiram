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
  // The deck queue is in content order, so a naive deal opens with
  // three Beatles songs in a row. Spread the queue itself: never the
  // same artist twice in a row while another artist is still waiting
  // (and never the same song), keeping the deck's own priority groups
  // in their relative order inside each pick — greedy and stable.
  function spreadQueue(queue, songsById) {
    const items = (queue || []).map((entry) => {
      const id = entry && typeof entry === 'object' ? entry.id : entry;
      const meta = (songsById || {})[id] || (songsById || {})[String(id)] || {};
      return { entry, id, artist: meta.artist || '' };
    });
    const out = [];
    const rest = items.slice();
    let lastId = null;
    let lastArtist = null;
    while (rest.length) {
      // frequency-first: among the entries that break neither rule, take
      // one from the artist with the most entries still waiting — a plain
      // first-fit strands same-artist pairs at the tail (Adele x2 did).
      let best = -1;
      let bestCount = -1;
      for (let i = 0; i < rest.length; i++) {
        const r = rest[i];
        if (r.id === lastId || r.artist === lastArtist) continue;
        let c = 0;
        for (const x of rest) if (x.artist === r.artist) c++;
        if (c > bestCount) { bestCount = c; best = i; }
      }
      if (best < 0) best = rest.findIndex((r) => r.id !== lastId);
      if (best < 0) best = 0;
      const r = rest.splice(best, 1)[0];
      out.push(r.entry);
      lastId = r.id;
      lastArtist = r.artist;
    }
    return out;
  }

  function buildRounds(rows, songsById, state, count, now, rng, level) {
    if (!Deck) throw new Error('deck module required');
    const songs = Object.values(songsById || {});
    const queue = spreadQueue(Deck.buildQueue(songs, state, now), songsById);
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
    if (level !== 'deck') {
      // A game is a mix, not songs first and bank never: the deck queue
      // leads the first half, bank words fill the second half, and any
      // song rounds beyond the half backfill if the bank runs short.
      const half = Math.ceil(count / 2);
      const backfill = rounds.splice(half);
      const songless = [];
      for (const r of rows || []) {
        const row = normalizeRow(r);
        if (row.songId != null) continue;
        if (level === 'easy' && !row.pictograms.length) continue;
        songless.push(row);
      }
      const shuffledSongless = songless.slice();
      const randFn = typeof rng === 'function' ? rng : Math.random;
      for (let i = shuffledSongless.length - 1; i > 0; i--) {
        const j = Math.floor(randFn() * (i + 1));
        const tmp = shuffledSongless[i]; shuffledSongless[i] = shuffledSongless[j]; shuffledSongless[j] = tmp;
      }
      for (const row of shuffledSongless) {
        if (rounds.length >= count) break;
        rounds.push({
          songId: null,
          word: row.word,
          he: row.he,
          example: row.example || '',
          title: 'מילון אמיר״ם',
          artist: '',
          youtubeId: '',
          pictograms: row.pictograms,
          parts: row.parts,
          forms: row.forms,
        });
      }
      for (const r of backfill) {
        if (rounds.length >= count) break;
        rounds.push(r);
      }
    }
    return rounds;
  }


  // ---------- deterministic matching (stages 1-2) ----------

  // Lowercase, strip punctuation, collapse whitespace.
  function normalize(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const IRREGULARS = {
    find: ['found'], speak: ['spoke', 'spoken'], break: ['broke', 'broken'],
    shake: ['shook', 'shaken'], fall: ['fell', 'fallen'], fight: ['fought'],
    overcome: ['overcame'], sing: ['sang', 'sung'], write: ['wrote', 'written'],
    grow: ['grew', 'grown'], shine: ['shone'], take: ['took', 'taken'],
    make: ['made'], feel: ['felt'], keep: ['kept'], leave: ['left'],
    bring: ['brought'], teach: ['taught'], think: ['thought'],
  };

  function doubleFinal(w) {
    return /^[a-z]{3,5}$/.test(w) && /[^aeiou][aeiou][^aeiouwxy]$/.test(w);
  }

  // The deterministic inflection set: base, plural/3rd person, past, -ing,
  // plus a small irregular table. Over-generation is harmless — matching
  // is whole-word, so a non-existent form simply never appears.
  function formsFor(word) {
    const w = normalize(word);
    const forms = new Set();
    if (!w) return forms;
    forms.add(w);
    if (w.includes(' ')) return forms;
    if (/(s|x|z|ch|sh)$/.test(w)) forms.add(w + 'es');
    else if (/[^aeiou]y$/.test(w)) forms.add(w.slice(0, -1) + 'ies');
    else forms.add(w + 's');
    if (w.endsWith('e')) forms.add(w + 'd');
    else if (/[^aeiou]y$/.test(w)) forms.add(w.slice(0, -1) + 'ied');
    else if (doubleFinal(w)) forms.add(w + w.slice(-1) + 'ed');
    else forms.add(w + 'ed');
    if (w.endsWith('ie')) forms.add(w.slice(0, -2) + 'ying');
    else if (w.endsWith('e') && !w.endsWith('ee')) forms.add(w.slice(0, -1) + 'ing');
    else if (doubleFinal(w)) forms.add(w + w.slice(-1) + 'ing');
    else forms.add(w + 'ing');
    for (const irr of IRREGULARS[w] || []) forms.add(irr);
    return forms;
  }

  // Synonyms from the data itself: rows whose Hebrew gloss is identical
  // are synonyms of each other (small/little both gloss קטן).
  function glossPeers(rows) {
    const byGloss = new Map();
    for (const r of rows || []) {
      const g = normalize(r.he);
      if (!g) continue;
      if (!byGloss.has(g)) byGloss.set(g, new Set());
      byGloss.get(g).add(normalize(r.word));
    }
    const peers = new Map();
    for (const set of byGloss.values()) {
      if (set.size < 2) continue;
      for (const w of set) {
        if (!peers.has(w)) peers.set(w, new Set());
        for (const other of set) if (other !== w) peers.get(w).add(other);
      }
    }
    return peers;
  }

  // The recognition family for a word: its inflections, the variants the
  // data file lists for it, and its gloss-synonyms with their inflections.
  function familyFor(word, dataForms, peers) {
    const fam = formsFor(word);
    for (const f of dataForms || []) {
      for (const x of formsFor(f)) fam.add(x);
      fam.add(normalize(f));
    }
    const p = peers && peers.get(normalize(word));
    if (p) for (const syn of p) for (const x of formsFor(syn)) fam.add(x);
    return fam;
  }

  // Whole-word (or whole-phrase) match on normalized text; boundaries are
  // string edges or spaces, so "support" never matches "supportive".
  function matchInText(text, family) {
    const t = ' ' + normalize(text) + ' ';
    let best = null;
    for (const f of family) {
      if (!f) continue;
      if (t.includes(' ' + f + ' ')) {
        if (!best || f.length > best.length) best = f;
      }
    }
    return best;
  }

  // Every pool word whose family appears in the text — the agent's ears.
  function candidatesIn(text, families) {
    const out = [];
    for (const [word, fam] of families) {
      const m = matchInText(text, fam);
      if (m) out.push({ word, matched: m });
    }
    return out;
  }

  // Spelling check: normalized equality plus the first divergence point.
  function checkSpelling(input, word) {
    const a = normalize(input).replace(/ /g, '');
    const b = normalize(word).replace(/ /g, '');
    if (a === b) return { ok: true, diffAt: -1 };
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    return { ok: false, diffAt: i };
  }

  // A miss in stages 1-2 writes markLearning for the word's song, at once.
  // (A correct answer writes nothing — "known" is a stage-0 decision.)
  function stageMiss(D, state, songId, now) {
    return D.markLearning(state, songId, now);
  }


  // ---------- start screen: progress + recommendation ----------

  // The pool's size in UNIQUE words: the same word in two songs is one
  // word (its duplicate rows are legitimate — one per song it appears in).
  function uniqueWordCount(rows) {
    const seen = new Set();
    for (const r of rows || []) seen.add(normalize(r.word));
    return seen.size;
  }

  // Progress in unique words, from the song-level deck state. A word is
  // learning while ANY of its songs is learning, known only when EVERY
  // song carrying it is known, and fresh otherwise.
  function poolProgress(rows, state) {
    const byWord = new Map();
    for (const r of rows || []) {
      const k = normalize(r.word);
      if (!byWord.has(k)) byWord.set(k, []);
      byWord.get(k).push(r);
    }
    let known = 0, learning = 0;
    for (const list of byWord.values()) {
      let anyLearning = false, allKnown = true;
      for (const r of list) {
        const e = state && state[r.songId];
        if (e && e.s === 'learning') anyLearning = true;
        if (!e || e.s !== 'known') allKnown = false;
      }
      if (anyLearning) learning++;
      else if (allKnown) known++;
    }
    const total = byWord.size;
    return { known, learning, fresh: total - known - learning, total };
  }

  // The most recently touched word: the deck state is per song, so this
  // is the first pool word of the song with the newest timestamp.
  function lastTouchedWord(rows, state) {
    let best = null;
    for (const r of rows || []) {
      const e = state && state[r.songId];
      if (e && (!best || e.at > best.at)) best = { word: r.word, he: r.he, at: e.at, s: e.s, songId: r.songId };
    }
    return best;
  }

  // Which stage fits this player right now:
  //  - unrated words remain -> stage 0 (sort the deck first)
  //  - words are marked learning -> stage 1 (the gentle picture round)
  //  - everything is known -> stage 2 (the real challenge)
  function recommendStage(rows, state) {
    const p = poolProgress((rows || []).filter((r) => r.songId != null), state);
    if (p.total === 0) return { stage: 0, reason: 'empty' };
    if (p.fresh > 0) return { stage: 0, reason: 'fresh', count: p.fresh };
    if (p.learning > 0) return { stage: 1, reason: 'learning', count: p.learning };
    return { stage: 2, reason: 'known', count: p.known };
  }


  // ---------- shared result in a link (no server) ----------

  // The end-of-game result, base64url-encoded JSON in the URL hash.
  function encodeResult(res) {
    const json = JSON.stringify(res);
    const b64 = typeof btoa !== 'undefined'
      ? btoa(unescape(encodeURIComponent(json)))
      : Buffer.from(json, 'utf8').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeResult(code) {
    try {
      const b64 = String(code).replace(/-/g, '+').replace(/_/g, '/');
      const json = typeof atob !== 'undefined'
        ? decodeURIComponent(escape(atob(b64)))
        : Buffer.from(b64, 'base64').toString('utf8');
      const res = JSON.parse(json);
      return res && Array.isArray(res.p) && Array.isArray(res.s) ? res : null;
    } catch (e) { return null; }
  }

  return { normalizeRow, stage0Swipe, buildRounds, spreadQueue, normalize, formsFor,
    glossPeers, familyFor, matchInText, candidatesIn, checkSpelling, stageMiss, IRREGULARS,
    poolProgress, lastTouchedWord, recommendStage, encodeResult, decodeResult, uniqueWordCount };
});
