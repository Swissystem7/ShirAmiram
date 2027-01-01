// ShirAmiram alias game: deterministic speech/text matching for the word
// pool. Pure logic, no DOM, no network. The deck is the single source of
// truth (src/deck.js, key shiramiram-deck-v1):
//   - Stage 0 (the swipe cards) IS the deck: it writes markKnown and
//     markLearning by the deck's own rules.
//   - Stages 1-2 (this game) write markLearning on a miss only; a correct
//     answer writes nothing. "Known" stays a stage-0 swipe decision.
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

  // Lowercase, strip punctuation, collapse whitespace. Hebrew text passes
  // through untouched apart from spacing.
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
    // stop -> stopped, run -> running: short word, one vowel, ends CVC.
    return /^[a-z]{3,5}$/.test(w) && /[^aeiou][aeiou][^aeiouwxy]$/.test(w);
  }

  // The deterministic inflection set for one word: base, plural/3rd person,
  // past, -ing, plus a small irregular table. Over-generation is harmless:
  // matching is whole-word, so a non-existent form simply never appears.
  function formsFor(word) {
    const w = normalize(word);
    const forms = new Set();
    if (!w) return forms;
    forms.add(w);
    if (w.includes(' ')) return forms; // phrases match as phrases only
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

  // Synonyms from the data itself: rows whose Hebrew gloss is identical are
  // treated as synonyms of each other (e.g. small/little both gloss קטן).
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

  // The full recognition family for a word: its inflections, any forms the
  // data file lists for it, and its gloss-synonyms (with their inflections).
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

  // Whole-word (or whole-phrase) match on normalized text. Returns the
  // matched form or null. Boundaries are string edges or spaces, so
  // "support" never matches inside "supportive".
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
  // families: Map word -> Set of forms. Returns [{word, matched}].
  function candidatesIn(text, families) {
    const out = [];
    for (const [word, fam] of families) {
      const m = matchInText(text, fam);
      if (m) out.push({ word, matched: m });
    }
    return out;
  }

  // Spelling check: normalized equality, plus the first position where the
  // attempt diverges from the target (for feedback). Case and stray
  // punctuation are forgiven; the letters are not.
  function checkSpelling(input, word) {
    const a = normalize(input).replace(/ /g, '');
    const b = normalize(word).replace(/ /g, '');
    if (a === b) return { ok: true, diffAt: -1 };
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    return { ok: false, diffAt: i };
  }

  // Stage 0 is the deck itself: a right swipe is markKnown, a left swipe is
  // markLearning, exactly the deck's rules — unlike stages 1-2 below.
  function stage0Swipe(D, state, songId, dir, now) {
    if (dir === 'know') return D.markKnown(state, songId, now);
    return D.markLearning(state, songId, now);
  }

  // A miss in stages 1-2 writes markLearning for the word's song, at once.
  function stageMiss(D, state, songId, now) {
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
      if (level === 'easy' && !(r.pictograms && r.pictograms.length)) continue;
      if (!bySong.has(r.songId)) bySong.set(r.songId, []);
      bySong.get(r.songId).push(r);
    }
    const rounds = [];
    const used = new Set();
    let cursor = new Map();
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
            example: row.example || meta.example || '',
            title: meta.title || '',
            artist: meta.artist || '',
            youtubeId: meta.youtubeId || '',
            pictograms: row.pictograms || [],
            parts: row.parts || null,
            forms: row.forms || [],
          });
          progressed = true;
          break;
        }
      }
      if (!progressed) break;
    }
    return rounds;
  }

  // Session result sharing without a server: the result rides in the URL.
  function encodeResult(obj) {
    const json = JSON.stringify(obj);
    return btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeResult(str) {
    try {
      const b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
      const obj = JSON.parse(decodeURIComponent(escape(atob(b64))));
      if (!obj || typeof obj !== 'object' || !obj.a) return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  return {
    normalize,
    formsFor,
    glossPeers,
    familyFor,
    matchInText,
    candidatesIn,
    checkSpelling,
    stage0Swipe,
    stageMiss,
    buildRounds,
    encodeResult,
    decodeResult,
    IRREGULARS,
  };
});
