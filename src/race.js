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
      if (rounds.length >= (count || 10)) break;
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
    return rounds;
  }

  return { LIMIT_MS, scoreFor, buildRounds };
});
