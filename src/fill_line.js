// "Fill the line" prototype game: a song's example sentence with one word
// blanked and three options. Pure round-building logic; the page
// (game-fill-line.html) owns the DOM, and a wrong answer sends the song
// back to the swipe deck as "not yet" via src/deck.js.
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShirAmiramFillLine = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // The example sentence with the target word replaced by a blank, or null
  // when the word does not appear in the example as a whole word.
  function blankOut(example, word) {
    if (typeof example !== 'string' || !word) return null;
    const re = new RegExp('\\b' + escapeRegExp(String(word)) + '\\b', 'i');
    if (!re.test(example)) return null;
    return example.replace(re, '_____');
  }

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

  // Build up to `count` rounds from the songs' highlight words. Distractors
  // are words from OTHER songs, so the answer is never given away by the
  // song on screen. rng is injectable for tests.
  function buildRounds(songs, count, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const pool = [];
    (songs || []).forEach((song) => {
      (song.highlight_words || []).forEach((w) => {
        const line = blankOut(w.example, w.word);
        if (line) pool.push({ song, word: w, line });
      });
    });
    const allWords = [];
    (songs || []).forEach((song) => {
      (song.highlight_words || []).forEach((w) => allWords.push(w.word));
    });
    const rounds = [];
    const picked = shuffled(pool, rand);
    for (const item of picked) {
      const ownWords = new Set((item.song.highlight_words || []).map((w) => String(w.word).toLowerCase()));
      const others = shuffled(
        Array.from(new Set(allWords.filter((w) => !ownWords.has(w.toLowerCase())))),
        rand
      );
      if (others.length < 2) continue;
      const options = shuffled([item.word.word, others[0], others[1]], rand);
      rounds.push({
        songId: item.song.id,
        title: item.song.title,
        artist: item.song.artist,
        youtubeId: item.song.youtube_id || null,
        example: item.word.example || '',
        word: item.word.word,
        he: item.word.he || '',
        explanation: item.word.explanation || '',
        line: item.line,
        options,
        answerIndex: options.indexOf(item.word.word)
      });
    }
    return spreadByArtist(rounds).slice(0, count || 10);
  }

  // The deal order players feel: never the same song twice in a row, and
  // never the same artist twice in a row while a different artist is
  // still waiting — three Beatles albums back to back reads as a broken
  // shuffle even when the shuffle itself is fair. Greedy and stable:
  // candidates keep their shuffled order inside each pick.
  function spreadByArtist(rounds) {
    const out = [];
    const rest = rounds.slice();
    let lastSong = null;
    let lastArtist = null;
    while (rest.length) {
      let i = rest.findIndex((r) => r.songId !== lastSong && r.artist !== lastArtist);
      if (i < 0) i = rest.findIndex((r) => r.songId !== lastSong);
      if (i < 0) i = 0;
      const r = rest.splice(i, 1)[0];
      out.push(r);
      lastSong = r.songId;
      lastArtist = r.artist;
    }
    return out;
  }

  return { blankOut, buildRounds, spreadByArtist };
});
