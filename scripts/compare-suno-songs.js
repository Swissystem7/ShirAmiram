#!/usr/bin/env node
// Compares the songs the generator makes now with data/suno_prompts/generated_songs.json.
// Reads only; it never writes the file. Usage: node scripts/compare-suno-songs.js
const amiram = require("../data/imports/amiram_vocab_full.json");
const content = require("../data/imports/content_v2.json");
const saved = require("../data/suno_prompts/generated_songs.json");
const suno = require("../src/suno_generator.js");

function compare(name, songs) {
	const fields = {};
	let changed = 0;
	for (let i = 0; i < Math.max(songs.length, saved.length); i++) {
		const a = songs[i] || {};
		const b = saved[i] || {};
		const diff = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
			(k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
		);
		if (diff.length) changed++;
		for (const k of diff) fields[k] = (fields[k] || 0) + 1;
	}
	console.log(`${name}: ${songs.length} songs, ${saved.length} in the file`);
	console.log(`  different songs: ${changed}`);
	for (const [k, n] of Object.entries(fields)) console.log(`  ${k}: ${n}`);
}

// The file was made without the words that content_v2 songs already teach.
compare(
	"as the file was made",
	suno.generateFullSuite(amiram, content.songs),
);
// suno-studio.html passes the vocabulary only.
compare("as suno-studio.html calls it", suno.generateFullSuite(amiram));
