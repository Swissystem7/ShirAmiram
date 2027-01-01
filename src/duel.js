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
    const queue = D.buildQueue(songs || [], state || {}, now || Date.now());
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

  return { pickCards };
});
