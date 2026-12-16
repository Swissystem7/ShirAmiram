const test = require("node:test");
const assert = require("node:assert/strict");
const {
	getWordFamily,
	derivePartOfSpeech,
	FAMILIES,
} = require("../src/word_family_builder.js");

test("lookup from verb", () => {
	const f = getWordFamily("create");
	assert.equal(f.rootKey, "create");
	assert.equal(f.adjective, "creative");
});
test("lookup from adjective", () => {
	assert.equal(getWordFamily("creative").verb, "create");
});
test("derive create->creative", () => {
	assert.equal(derivePartOfSpeech("create", "adjective"), "creative");
});
test("derive adverb", () => {
	assert.equal(derivePartOfSpeech("happy", "adverb"), "happily");
});
test("empty/unknown", () => {
	assert.equal(getWordFamily(""), null);
	assert.equal(getWordFamily("zzzz"), null);
	assert.equal(derivePartOfSpeech("zzzz", "noun"), null);
});
test("family count and uppercase", () => {
	assert.equal(FAMILIES.length, 118);
	assert.equal(getWordFamily("SUCCESS").adverb, "successfully");
});

test("Amiram list words have their families", () => {
	assert.equal(getWordFamily("significant").noun, "significance");
	assert.equal(getWordFamily("evolve").adjective, "evolutionary");
	assert.equal(derivePartOfSpeech("persist", "adverb"), "persistently");
	assert.equal(getWordFamily("consequent").rootKey, "consequence");
});
test("a missing form is null, not a made-up word", () => {
	assert.equal(getWordFamily("mutual").noun, null);
	assert.equal(derivePartOfSpeech("assume", "adverb"), null);
});
test("no word form belongs to two families", () => {
	const owner = new Map();
	for (const f of FAMILIES) {
		for (const k of ["rootKey", "noun", "verb", "adjective", "adverb"]) {
			const w = f[k];
			if (!w) continue;
			if (owner.has(w)) assert.equal(owner.get(w), f.rootKey, w);
			owner.set(w, f.rootKey);
		}
	}
});
test("most of the Amiram list has a family", () => {
	const vocab = require("../src/amiram_vocab_data.js");
	const covered = vocab.filter((v) => getWordFamily(v.word)).length;
	assert.ok(covered >= 60, String(covered));
});
