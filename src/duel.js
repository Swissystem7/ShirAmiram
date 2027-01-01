// "Deck duel" prototype: two players, one device, one shared pile — the
// swipe deck's own "not yet" songs first. Players alternate; on your turn
// you get a fill-the-line card from that pile and teach it by solving it.
// Pure logic; the page (game-duel.html) owns turns, names and the DOM.
// A miss keeps the song in the deck as "not yet" via src/deck.js.
((root, factory) => {
  if (typeof module === 'object' && module.exports) {
    const deck = require('./deck.js');
    const fill = require('./fill_line.js');
    module.exports = factory(deck, fill);
  } else {
    root.ShirAmiramDuel = factory(root.ShirAmiramDeck, root.ShirAmiramFillLine);
  }
})(typeof self !== 'undefined' ? self : this, (D, F) => {
  function shuffled(items, rng) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // Cards come from the deck queue itself: songs marked "not yet" lead,
  // then fresh songs, then known songs whose stamp expired — exactly the
  // order the deck would deal them. Each card is a fill-the-line round on
  // one of the song's words, distractors from other songs.
  function pickCards(songs, state, count, now, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const byId = new Map((songs || []).map((s) => [s.id, s]));
    const queue = spreadQueue(D.buildQueue(songs || [], state || {}, now || Date.now()), byId, state || {});
    const allWords = [];
    (songs || []).forEach((song) => (song.highlight_words || []).forEach((w) => allWords.push(w.word)));
    const cards = [];
    let fromLearning = 0;
    for (const id of queue) {
      if (cards.length >= (count || 10)) break;
      const song = byId.get(id);
      if (!song) continue;
      const ownWords = new Set((song.highlight_words || []).map((w) => String(w.word).toLowerCase()));
      let card = null;
      for (const w of shuffled((song.highlight_words || []).slice(), rand)) {
        const line = F.blankOut(w.example, w.word);
        if (!line) continue;
        const others = shuffled(Array.from(new Set(allWords.filter((x) => !ownWords.has(x.toLowerCase())))), rand);
        if (others.length < 2) continue;
        const options = shuffled([w.word, others[0], others[1]], rand);
        card = {
          songId: song.id,
          title: song.title,
          artist: song.artist,
          youtubeId: song.youtube_id || null,
          word: w.word,
          he: w.he || '',
          explanation: w.explanation || '',
          example: w.example || '',
          line,
          options,
          answerIndex: options.indexOf(w.word),
          source: state && state[id] && state[id].s === 'learning' ? 'learning' : 'fresh'
        };
        break;
      }
      if (card) {
        if (card.source === 'learning') fromLearning++;
        cards.push(card);
      }
    }
    return { cards, fromLearning };
  }

  // The deck queue is in content order, so an unspread deal opens with
  // three Beatles albums in a row. Spread it by artist (frequency-first,
  // so no same-artist pair strands at the tail), without breaking the
  // deck's pedagogy: the "not yet" songs still lead as one block, the
  // rest follow — the spread runs inside each block and carries the
  // last artist across the boundary.
  function spreadQueue(queue, byId, state) {
    const isLearning = (id) => state && state[id] && state[id].s === 'learning';
    const blocks = [[], []];
    for (const id of queue || []) blocks[isLearning(id) ? 0 : 1].push(id);
    const out = [];
    let lastId = null;
    let lastArtist = null;
    for (const block of blocks) {
      const rest = block.slice();
      while (rest.length) {
        let best = -1;
        let bestCount = -1;
        for (let i = 0; i < rest.length; i++) {
          const song = byId.get(rest[i]);
          const artist = song ? song.artist : '';
          if (rest[i] === lastId || artist === lastArtist) continue;
          let c = 0;
          for (const x of rest) { const s2 = byId.get(x); if ((s2 ? s2.artist : '') === artist) c++; }
          if (c > bestCount) { bestCount = c; best = i; }
        }
        if (best < 0) best = rest.findIndex((id) => id !== lastId);
        if (best < 0) best = 0;
        const id = rest.splice(best, 1)[0];
        const song = byId.get(id);
        out.push(id);
        lastId = id;
        lastArtist = song ? song.artist : '';
      }
    }
    return out;
  }

  // Cards from normalized entries (songs and/or bank words — see
  // src/word_pool.js). Song entries keep the deck's queue order
  // (learning songs first); bank entries have no deck, so they follow
  // as fresh cards. Same card shape and rules as pickCards.
  function pickEntryCards(entries, songs, state, count, now, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const queue = D.buildQueue(songs || [], state || {}, now || Date.now());
    const rank = new Map(queue.map((id, i) => [id, i]));
    const groupOf = (e) => (e.songId != null ? 's' + e.songId : 'w' + String(e.word || '').toLowerCase());
    const allWords = Array.from(new Set((entries || []).map((e) => e.word)));
    const songEntries = (entries || []).filter((e) => e.songId != null);
    const bankEntries = shuffled((entries || []).filter((e) => e.songId == null), rand);
    const ordered = [];
    const bySong = new Map();
    songEntries.forEach((e) => { if (!bySong.has(e.songId)) bySong.set(e.songId, []); bySong.get(e.songId).push(e); });
    bySong.forEach((list) => { shuffled(list, rand).forEach((e) => ordered.push(e)); });
    ordered.sort((x, y) => (rank.has(x.songId) ? rank.get(x.songId) : 1e9) - (rank.has(y.songId) ? rank.get(y.songId) : 1e9));
    // Learning-song cards lead (they are the head of `ordered`); the
    // fresh tail interleaves bank cards with song cards (1 : up to 3),
    // so a ten-card duel actually plays the bank too.
    const lead = ordered.filter((e) => state && state[e.songId] && state[e.songId].s === 'learning');
    const restSongs = ordered.filter((e) => !(state && state[e.songId] && state[e.songId].s === 'learning'));
    const fresh = [];
    let bi = 0;
    for (const e of restSongs) {
      fresh.push(e);
      for (let k = 0; k < 3 && bi < bankEntries.length; k++) fresh.push(bankEntries[bi++]);
    }
    while (bi < bankEntries.length) fresh.push(bankEntries[bi++]);
    const deal = lead.concat(fresh);
    const cards = [];
    let fromLearning = 0;
    for (const e of deal) {
      if (cards.length >= (count || 10)) break;
      const line = e.bankId != null ? F.blankOutForm(e.example, e.word) : F.blankOut(e.example, e.word);
      if (!line) continue;
      const g = groupOf(e);
      const ownWords = new Set((entries || []).filter((x) => groupOf(x) === g).map((x) => String(x.word).toLowerCase()));
      const others = shuffled(allWords.filter((w) => !ownWords.has(w.toLowerCase())), rand);
      if (others.length < 2) continue;
      const options = shuffled([e.word, others[0], others[1]], rand);
      const source = e.songId != null && state && state[e.songId] && state[e.songId].s === 'learning' ? 'learning' : 'fresh';
      if (source === 'learning') fromLearning++;
      cards.push({
        songId: e.songId != null ? e.songId : null,
        bankId: e.bankId != null ? e.bankId : null,
        title: e.title,
        artist: e.artist,
        youtubeId: e.youtubeId || null,
        word: e.word,
        he: e.he || '',
        explanation: e.explanation || '',
        example: e.example || '',
        line,
        options,
        answerIndex: options.indexOf(e.word),
        source
      });
    }
    return { cards: F.spreadByArtist ? F.spreadByArtist(cards) : cards, fromLearning };
  }

  return { pickCards, pickEntryCards, spreadQueue };
});
