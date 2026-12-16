// Word insights in the vocabulary table: the word's family (word_family_builder.js) and, where it
// is reliable, its prefix and suffix (prefix_suffix_engine.js). Kept out of index.html so the page
// stays under its size budget; it watches #vocab-table and adds a line under each word.
((root, factory) => {
	if (typeof module === "object" && module.exports) {
		module.exports = factory(root, require("./word_family_builder.js"), require("./prefix_suffix_engine.js"));
	} else {
		root.ShirAmiramWordInsights = factory(root, root.ShirAmiramWordFamilyBuilder, root.ShirAmiramPrefixSuffixEngine);
	}
})(typeof self !== "undefined" ? self : this, (root, WF, PS) => {
	const POS_HE = { noun: "שם עצם", verb: "פועל", adjective: "שם תואר", adverb: "תואר הפועל" };
	const HE_POS = { "שם עצם": "noun", פועל: "verb", "שם תואר": "adjective", "תואר הפועל": "adverb" };
	// A suffix is shown only when it matches the word's part of speech and leaves a stem of 4+ letters,
	// so "never", "legal" or "element" are not split. -er/-or are left out: too many false splits (factor, labor).
	const SUFFIX_POS = {
		ness: "noun", ment: "noun", tion: "noun", sion: "noun", ity: "noun",
		able: "adjective", ible: "adjective", less: "adjective", ful: "adjective", ous: "adjective", ive: "adjective", al: "adjective",
		ly: "adverb",
	};

	function familyLine(word) {
		const fam = WF && WF.getWordFamily(word);
		if (!fam) return "";
		const w = String(word).toLowerCase().trim();
		const parts = [];
		const seen = new Set([w]);
		for (const pos of ["noun", "verb", "adjective", "adverb"]) {
			const form = fam[pos];
			if (!form || seen.has(form)) continue;
			seen.add(form);
			parts.push(`${form} (${POS_HE[pos]})`);
		}
		return parts.length ? `משפחה: ${parts.join(" · ")}` : "";
	}

	// known: a Set of lower-case English words; a prefix counts only when what is left is a known word.
	function affixLine(word, pos, known) {
		if (!PS || typeof word !== "string") return "";
		const d = PS.decomposeAffixes(word);
		if (!d.hasAffixes) return "";
		const lower = word.toLowerCase().trim();
		const bits = [];
		if (d.prefix && known && known.has(lower.slice(d.prefix.length))) bits.push(`${d.prefix}- = ${d.prefixMeaning}`);
		if (d.suffix && pos && SUFFIX_POS[d.suffix] === pos && d.baseRoot.length >= 4) bits.push(`-${d.suffix} = ${d.suffixMeaning}`);
		return bits.length ? `תחילית/סיומת: ${bits.join(" · ")}` : "";
	}

	function knownWords() {
		const set = new Set();
		const data = root.AMIRAM_VOCAB_DATA;
		if (Array.isArray(data)) for (const v of data) if (v && typeof v.word === "string") set.add(v.word.toLowerCase());
		if (WF) for (const f of WF.FAMILIES) for (const k of ["noun", "verb", "adjective", "adverb"]) set.add(f[k]);
		return set;
	}

	let known = null;
	function enrichRow(tr) {
		if (!tr || tr.dataset.wordInsights) return;
		tr.dataset.wordInsights = "1";
		const cells = tr.children;
		const wordEl = cells[0] && cells[0].querySelector("span.font-bold");
		if (!wordEl) return;
		const word = wordEl.textContent;
		const pos = HE_POS[(cells[2] && cells[2].textContent.trim()) || ""] || null;
		if (!known) known = knownWords();
		const lines = [familyLine(word), affixLine(word, pos, known)].filter(Boolean);
		for (const text of lines) {
			const div = root.document.createElement("div");
			div.className = "word-insight text-xs text-slate-400 mt-0.5";
			div.dir = "rtl"; // Hebrew line inside the left-to-right word cell
			div.textContent = text;
			cells[0].appendChild(div);
		}
	}

	function start() {
		const table = root.document && root.document.getElementById("vocab-table");
		if (!table) return;
		const run = () => {
			for (const tr of table.querySelectorAll("tr")) enrichRow(tr);
		};
		run();
		new root.MutationObserver(run).observe(table, { childList: true });
	}

	if (root.document) {
		if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", start);
		else start();
	}

	return { familyLine, affixLine, enrichRow };
});
