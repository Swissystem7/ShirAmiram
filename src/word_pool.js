/* ShirAmiram unified word pool.
   The games used to play only the 113 song words (data/alias-words.json
   is derived from the songs alone). The Amiram bank holds 650 words —
   a nearly disjoint set (one word overlaps) — so the unified pool is
   the union: every bank word plus every song word, 762 unique words
   with the current data, all derived at runtime from the real files.
   A bank word carries no song: its cover is generated from the word
   itself (src/cover_art.js) and its label is the dictionary, not a
   song title. Song words keep their song, cover and deck link. */
(function (root) {
	"use strict";

	function hashWord(word) {
		var h = 5381;
		var s = String(word || "");
		for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
		return h;
	}

	function norm(word) {
		return String(word || "").trim().toLowerCase();
	}

	/* Bank entries: the 650 Amiram words, enriched from the alias clues
	   (synonyms + English definition, keyed by the same vocabulary id).
	   The label fields follow the games' convention: title is what the
	   cover shade shows, artist the second line — a bank word's title
	   is the dictionary itself. */
	function bankEntries(bank, clues) {
		return (bank || []).map(function (b) {
			var clue = (clues && (clues[String(b.id)] || clues[b.id])) || {};
			return {
				word: b.word,
				he: b.hebrew_translation || "",
				emoji: Array.isArray(b.emoji) ? b.emoji : [],
				parts: [],
				variants: [],
				example: b.sample_sentence || "",
				explanation: b.hebrew_definition || "",
				def: clue.en_def || "",
				synonyms: Array.isArray(clue.synonyms) ? clue.synonyms : [],
				songId: null,
				bankId: b.id,
				title: "מילון אמיר״ם",
				artist: "",
				youtubeId: null,
			};
		});
	}

	/* Song entries: one per highlight word of every song, joined with
	   the alias rows (pictograms, parts, variants) for the same song. */
	function songEntries(content, aliasRows) {
		var byKey = new Map();
		(aliasRows || []).forEach(function (r) {
			byKey.set(r.songId + "|" + norm(r.word), r);
		});
		var out = [];
		((content && content.songs) || []).forEach(function (song) {
			(song.highlight_words || []).forEach(function (w) {
				var a = byKey.get(song.id + "|" + norm(w.word)) || {};
				out.push({
					word: w.word,
					he: w.he || a.he || "",
					emoji: Array.isArray(a.emoji) ? a.emoji : [],
					parts: Array.isArray(a.parts) ? a.parts : [],
					variants: Array.isArray(a.variants) ? a.variants : [],
					example: w.example || "",
					explanation: w.explanation || "",
					def: "",
					synonyms: [],
					songId: song.id,
					bankId: null,
					title: song.title,
					artist: song.artist,
					youtubeId: song.youtube_id || null,
				});
			});
		});
		return out;
	}

	/* The union: song entries first (they carry the deck), then every
	   bank word no song already teaches. Dedupe is by normalized word,
	   so a word in both sets appears once, as its song entry. */
	function mergeEntries(songs, bank) {
		var seen = new Set();
		var out = [];
		(songs || []).forEach(function (e) {
			seen.add(norm(e.word));
			out.push(e);
		});
		(bank || []).forEach(function (e) {
			if (seen.has(norm(e.word))) return;
			seen.add(norm(e.word));
			out.push(e);
		});
		return out;
	}

	function uniqueWordCount(entries) {
		var seen = new Set();
		(entries || []).forEach(function (e) {
			seen.add(norm(e.word));
		});
		return seen.size;
	}

	var api = {
		hashWord: hashWord,
		bankEntries: bankEntries,
		songEntries: songEntries,
		mergeEntries: mergeEntries,
		uniqueWordCount: uniqueWordCount,
	};
	if (typeof module !== "undefined" && module.exports) module.exports = api;
	root.ShirAmiramWordPool = api;
})(typeof window !== "undefined" ? window : globalThis);
