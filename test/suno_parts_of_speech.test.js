// The study-song generator must only sing a word where its part of speech fits.
const test = require("node:test");
const assert = require("node:assert/strict");

const amiram = require("../data/imports/amiram_vocab_full.json");
const suno = require("../src/suno_generator.js");

// The generator rotates its lines by song number. This many songs shows a word
// in every line that its kind can get.
const SONGS = 96;
const suite = suno.generateFullSuite(amiram);

const isHeader = (line) =>
	/^\[(Verse \d|Chorus|Bridge|Outro)\]$/.test(line) || line === "";
const tagOf = (word) => `[${word.toUpperCase()}]`;
const phraseOf = (item) =>
	suno.phraseForWord(item.word, item.part_of_speech || item.pos);

/** Every different line the generator can sing this word in. */
function linesFor(item) {
	const lines = new Set();
	for (let i = 0; i < SONGS; i++) {
		for (const line of suno.generateSongForWords(i, [item]).lyrics.split("\n")) {
			if (line.includes(tagOf(item.word))) lines.add(line);
		}
	}
	assert.ok(lines.size >= 16, `${item.word}: only ${lines.size} lines`);
	return [...lines];
}

function chorusOf(song) {
	return song.lyrics.split("[Chorus]\n")[1].split("\n\n")[0].split("\n");
}

// The words that have a phrase of their own in the generator. The vocabulary keeps
// growing, and words without one are covered by the "new word" test below.
const words = (pos) =>
	amiram.filter(
		(w) => w.part_of_speech === pos && phraseOf(w).kind !== "any",
	);
// The place of a verb: right after "we", "to", "let's", "never" and the like.
const VERB_PLACE =
	/(?:\b(?:to|we|you|they|let's|can|will|never|ever|not|don't)|'ll) \[/i;
const CLAUSE_START = /^(?:When|Whenever|While|As|Each time that|If) /;

test("verb: sits only where a verb belongs, with its object", () => {
	const verbs = words("verb");
	assert.ok(verbs.length > 100);
	for (const w of verbs) {
		const { kind } = phraseOf(w);
		assert.ok(["do", "avoid", "happens"].includes(kind), `${w.word}: ${kind}`);
		for (const line of linesFor(w)) {
			if (kind === "happens") {
				// It has its own subject: "When the stars [EMERGE], ..."
				assert.match(line, CLAUSE_START);
				assert.match(line, /\w \[/);
				assert.doesNotMatch(line, VERB_PLACE);
			} else {
				assert.match(line, VERB_PLACE);
			}
		}
	}
});

test("noun: never sits in the place of a verb or after 'so'", () => {
	const nouns = words("noun");
	assert.ok(nouns.length > 70);
	for (const w of nouns) {
		assert.ok(["good", "bad"].includes(phraseOf(w).kind), w.word);
		for (const line of linesFor(w)) {
			assert.doesNotMatch(line, VERB_PLACE);
			assert.doesNotMatch(line, /\bso \[/);
			// It has an article or another word that belongs to it.
			assert.match(line, /[a-z] \[/);
		}
	}
});

test("adjective: always describes a noun, never replaces a verb", () => {
	const adjectives = words("adjective");
	assert.ok(adjectives.length > 100);
	for (const w of adjectives) {
		const { kind, text } = phraseOf(w);
		assert.ok(["good", "bad"].includes(kind), w.word);
		// "a [CRUCIAL] clue", or "a leader [COGNIZANT] of the risks"
		assert.match(text, /^[a-z' ]+ \[[A-Z]+\] [a-z]/, text);
		for (const line of linesFor(w)) assert.doesNotMatch(line, VERB_PLACE);
	}
});

test("adverb: goes between the subject and its verb, or is only named", () => {
	for (const word of ["gradually", "often", "hardly"]) {
		assert.equal(suno.phraseForWord(word, "adverb").kind, "adverb");
		for (const line of linesFor({ word, part_of_speech: "adverb" })) {
			assert.match(line, /^(?:We|The [a-z ]+) \[[A-Z]+\] [a-z]+/);
		}
	}
	for (const word of ["very", "early", "well"]) {
		assert.deepEqual(suno.phraseForWord(word, "adverb"), {
			kind: "any",
			text: `the adverb “${tagOf(word)}”`,
		});
	}
});

test("conjunction: albeit joins two adjectives", () => {
	const [albeit] = words("conjunction");
	assert.equal(albeit.word, "albeit");
	for (const line of linesFor(albeit)) {
		assert.ok(line.includes("a slow, [ALBEIT] steady, climb"), line);
	}
});

test("missing or unknown part of speech is not guessed", () => {
	for (const pos of [undefined, null, "", "preposition", "constructor"]) {
		assert.deepEqual(suno.phraseForWord("achieve", pos), {
			kind: "any",
			text: "the word “[ACHIEVE]”",
		});
	}
	for (const input of ["achieve", { word: "achieve" }]) {
		const song = suno.generateSongForWords(0, [input]);
		assert.equal(song.word_details[0].pos, "unknown");
		assert.ok(song.lyrics.includes("the word “[ACHIEVE]”"));
	}
});

test("a new word without a written phrase gets one that is right for its kind", () => {
	const expected = {
		verb: "the verb “to [ZORB]”",
		noun: "the [ZORB]",
		adjective: "something [ZORB]",
	};
	for (const [pos, text] of Object.entries(expected)) {
		assert.deepEqual(suno.phraseForWord("zorb", pos), { kind: "any", text });
		for (const line of linesFor({ word: "zorb", pos })) {
			assert.ok(line.includes(text), line);
		}
	}
	// Short labels mean the same.
	assert.deepEqual(
		suno.phraseForWord("achieve", "V."),
		suno.phraseForWord("achieve", "verb"),
	);
	// A label that doesn't match the written phrase wins over the phrase.
	assert.equal(suno.phraseForWord("achieve", "noun").text, "the [ACHIEVE]");
});

test("a / an fits the word after it in every phrase", () => {
	for (const w of amiram) {
		const { text } = phraseOf(w);
		assert.equal(text.split(tagOf(w.word)).length, 2, text);
		assert.doesNotMatch(text, /\ba \[[AEIOU]/, text);
		assert.doesNotMatch(text, /\ban \[[^AEIOU]/, text);
	}
});

test("no two songs share a chorus line", () => {
	const owner = new Map();
	for (const song of suite) {
		const chorus = chorusOf(song);
		assert.equal(chorus.length, 4);
		for (const line of chorus) {
			assert.ok(
				!owner.has(line),
				`songs ${owner.get(line)} and ${song.id}: ${line}`,
			);
			owner.set(line, song.id);
		}
	}
	assert.equal(owner.size, suite.length * 4);
});

test("songs are not one template with the words swapped", () => {
	const uses = new Map();
	for (const song of suite) {
		const phrases = song.word_details.map((d) => phraseOf(d).text);
		const frames = song.lyrics
			.split("\n")
			.filter((line) => !isHeader(line))
			.map((line) => phrases.reduce((l, p) => l.replace(p, "{}"), line));
		assert.equal(new Set(frames).size, frames.length, `song ${song.id}`);
		for (const f of frames) uses.set(f, (uses.get(f) || 0) + 1);
	}
	const [line, count] = [...uses].sort((a, b) => b[1] - a[1])[0];
	assert.ok(count <= suite.length / 4, `in ${count} of ${suite.length} songs: ${line}`);
});

test("the same words always give the same songs", () => {
	assert.deepEqual(suno.generateFullSuite(amiram), suite);
});
