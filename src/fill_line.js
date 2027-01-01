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

  // Regular English forms of a headword, longest first. The bank's
  // sample sentences sometimes use an inflected form (presume ->
  // presumed); the headword stays the answer, the form is what gets
  // blanked.
  function formsFor(word) {
    const w = String(word || '');
    if (!w) return [];
    const forms = new Set([w]);
    if (/[^aeiou]y$/i.test(w)) { forms.add(w.slice(0, -1) + 'ies'); forms.add(w.slice(0, -1) + 'ied'); }
    if (/e$/i.test(w)) { forms.add(w + 'd'); forms.add(w.slice(0, -1) + 'ing'); }
    forms.add(w + 's'); forms.add(w + 'es'); forms.add(w + 'ed'); forms.add(w + 'ing');
    return Array.from(forms).sort((a, b) => b.length - a.length);
  }

  // blankOut, but tolerant of inflection: exact headword first, then
  // any regular form of it. Returns the blanked line or null.
  function blankOutForm(example, word) {
    const exact = blankOut(example, word);
    if (exact) return exact;
    if (typeof example !== 'string' || !word) return null;
    for (const form of formsFor(word)) {
      if (form === word) continue;
      const line = blankOut(example, form);
      if (line) return line;
    }
    return null;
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

  // Build up to `count` rounds from normalized entries (songs and/or
  // bank words — see src/word_pool.js). Distractors are words from
  // OTHER groups (another song, or another bank word), so the answer
  // is never given away by the card on screen. rng is injectable.
  function buildEntryRounds(entries, count, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const groupOf = (e) => (e.songId != null ? 's' + e.songId : 'w' + String(e.word || '').toLowerCase());
    const pool = [];
    (entries || []).forEach((e) => {
      // Song words blank only in their exact form (the documented
      // pool rule); bank words may also blank an inflected form,
      // because the bank's sample sentences inflect freely.
      const line = e.bankId != null ? blankOutForm(e.example, e.word) : blankOut(e.example, e.word);
      if (line) pool.push({ entry: e, line });
    });
    const allWords = Array.from(new Set((entries || []).map((e) => e.word)));
    const rounds = [];
    const picked = shuffled(pool, rand);
    for (const item of picked) {
      const g = groupOf(item.entry);
      const ownWords = new Set((entries || []).filter((e) => groupOf(e) === g).map((e) => String(e.word).toLowerCase()));
      const others = shuffled(
        Array.from(new Set(allWords.filter((w) => !ownWords.has(w.toLowerCase())))),
        rand
      );
      if (others.length < 2) continue;
      const options = shuffled([item.entry.word, others[0], others[1]], rand);
      rounds.push({
        songId: item.entry.songId != null ? item.entry.songId : null,
        bankId: item.entry.bankId != null ? item.entry.bankId : null,
        title: item.entry.title,
        artist: item.entry.artist,
        youtubeId: item.entry.youtubeId || null,
        example: item.entry.example || '',
        word: item.entry.word,
        he: item.entry.he || '',
        explanation: item.entry.explanation || '',
        line: item.line,
        options,
        answerIndex: options.indexOf(item.entry.word)
      });
    }
    return spreadByArtist(rounds).slice(0, count || 10);
  }

  // Build up to `count` rounds from the songs' highlight words.
  function buildRounds(songs, count, rng) {
    return buildEntryRounds(entriesFromSongs(songs), count, rng);
  }


  // The deal order players feel: never the same song twice in a row, and
  // never the same artist twice in a row while a different artist is
  // still waiting — three Beatles albums back to back reads as a broken
  // shuffle even when the shuffle itself is fair. Greedy and stable:
  // candidates keep their shuffled order inside each pick.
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

  return { blankOut, blankOutForm, formsFor, buildRounds, buildEntryRounds, spreadByArtist };
});
