// "Recognition race" prototype: a Hebrew meaning on screen, four English
// words from four different songs, and a clock. Pure logic; the page
// (game-race.html) owns the DOM and the timer. A miss sends the song back
// to the swipe deck as "not yet" via src/deck.js, like the other games.
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShirAmiramRace = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const LIMIT_MS = 10000;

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

  // Points for a correct answer: 100 base + up to 100 for the time left.
  function scoreFor(remainingMs, limitMs) {
    const limit = limitMs > 0 ? limitMs : LIMIT_MS;
    const left = Math.max(0, Math.min(limit, remainingMs || 0));
    return 100 + Math.round((100 * left) / limit);
  }

  // Rounds: a target word whose Hebrew meaning is the question; the three
  // distractors come from three OTHER songs (never the song on screen, and
  // never each other's song), so the cover cannot give the answer away by
  // elimination.
  function buildRounds(songs, count, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const targets = [];
    (songs || []).forEach((song) => {
      (song.highlight_words || []).forEach((w) => targets.push({ song, word: w }));
    });
    const rounds = [];
    for (const item of shuffled(targets, rand)) {
      const ownWords = new Set((item.song.highlight_words || []).map((w) => String(w.word).toLowerCase()));
      const bySong = new Map();
      (songs || []).forEach((song) => {
        if (song.id === item.song.id) return;
        (song.highlight_words || []).forEach((w) => {
          if (ownWords.has(String(w.word).toLowerCase())) return;
          if (!bySong.has(song.id)) bySong.set(song.id, []);
          bySong.get(song.id).push(w.word);
        });
      });
      const songIds = shuffled(Array.from(bySong.keys()), rand);
      const distractors = [];
      for (const id of songIds) {
        if (distractors.length >= 3) break;
        const words = bySong.get(id).filter((w) => !distractors.some((d) => d.toLowerCase() === w.toLowerCase()));
        if (words.length) distractors.push(words[Math.floor(rand() * words.length)]);
      }
      if (distractors.length < 3) continue;
      const options = shuffled([item.word.word].concat(distractors), rand);
      rounds.push({
        songId: item.song.id,
        title: item.song.title,
        artist: item.song.artist,
        youtubeId: item.song.youtube_id || null,
        word: item.word.word,
        he: item.word.he || '',
        explanation: item.word.explanation || '',
        example: item.word.example || '',
        options,
        answerIndex: options.indexOf(item.word.word)
      });
    }
    return spreadByArtist(rounds).slice(0, count || 10);
  }

  // The deal order players feel: never the same song twice in a row, and
  // never the same artist twice in a row while a different artist is
  // still waiting — three Beatles albums back to back reads as a broken
  // shuffle even when the shuffle itself is fair. Greedy and stable.
  function spreadByArtist(rounds) {
    const songKey = (r) => (r.songId != null ? 's' + r.songId : 'w' + String(r.word || '').toLowerCase());
    const artistKey = (r) => (r.songId != null ? r.artist : songKey(r));
    const out = [];
    const rest = rounds.slice();
    let lastSong = null;
    let lastArtist = null;
    while (rest.length) {
      let i = rest.findIndex((r) => songKey(r) !== lastSong && artistKey(r) !== lastArtist);
      if (i < 0) i = rest.findIndex((r) => songKey(r) !== lastSong);
      if (i < 0) i = 0;
      const r = rest.splice(i, 1)[0];
      out.push(r);
      lastSong = songKey(r);
      lastArtist = artistKey(r);
    }
    return out;
  }

  function entriesFromSongs(songs) {
    const out = [];
    (songs || []).forEach((song) => {
      (song.highlight_words || []).forEach((w) => {
        out.push({
          songId: song.id, bankId: null,
          title: song.title, artist: song.artist, youtubeId: song.youtube_id || null,
          word: w.word, he: w.he || '', example: w.example || '', explanation: w.explanation || ''
        });
      });
    });
    return out;
  }

  // Rounds from normalized entries (songs and/or bank words — see
  // src/word_pool.js): the target is an entry, the three distractors
  // are words from three OTHER groups (another song, or another bank
  // word), so the card never gives its own answer away.
  function buildEntryRounds(entries, count, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const groupOf = (e) => (e.songId != null ? 's' + e.songId : 'w' + String(e.word || '').toLowerCase());
    const byGroup = new Map();
    (entries || []).forEach((e) => {
      const g = groupOf(e);
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(e.word);
    });
    const rounds = [];
    for (const item of shuffled((entries || []).slice(), rand)) {
      const own = groupOf(item);
      const groupKeys = shuffled(Array.from(byGroup.keys()).filter((g) => g !== own), rand);
      const distractors = [];
      for (const g of groupKeys) {
        if (distractors.length >= 3) break;
        const words = byGroup.get(g).filter((w) => !distractors.some((d) => d.toLowerCase() === w.toLowerCase()));
        if (words.length) distractors.push(words[Math.floor(rand() * words.length)]);
      }
      if (distractors.length < 3) continue;
      const options = shuffled([item.word].concat(distractors), rand);
      rounds.push({
        songId: item.songId != null ? item.songId : null,
        bankId: item.bankId != null ? item.bankId : null,
        title: item.title,
        artist: item.artist,
        youtubeId: item.youtubeId || null,
        word: item.word,
        he: item.he || '',
        explanation: item.explanation || '',
        example: item.example || '',
        options,
        answerIndex: options.indexOf(item.word)
      });
    }
    return spreadByArtist(rounds).slice(0, count || 10);
  }

  return { LIMIT_MS, scoreFor, buildRounds, buildEntryRounds, spreadByArtist };
});
