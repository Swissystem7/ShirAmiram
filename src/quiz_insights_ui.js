// Quiz insights: after an answer, names the signal words in the sentence (contextual_clue_analyzer.js),
// and keeps the learner's wrong word choices to show a breakdown by mistake type on the dashboard
// (error_analytics.js). Kept out of index.html so the page stays under its size budget.
((root, factory) => {
	if (typeof module === "object" && module.exports) module.exports = factory(root);
	else root.ShirAmiramQuizInsights = factory(root);
})(typeof self !== "undefined" ? self : this, (root) => {
	const KEY = "shiramiram:mistakes";
	const MAX = 200;
	const WORD = /^[A-Za-z][A-Za-z'-]*$/;
	const TYPE_HE = { CONTRAST: "ניגוד", CAUSE_EFFECT: "סיבה ותוצאה", ADDITION: "הוספה" };
	const DIR_HE = {
		OPPOSITE_MEANING: "המשפט מתהפך: חפשו מילה בכיוון ההפוך",
		REINFORCING: "המשפט ממשיך באותו כיוון",
	};

	function clueLine(sentence, analyzer) {
		const A = analyzer || root.ShirAmiramContextualClueAnalyzer;
		if (!A || typeof sentence !== "string") return "";
		const hits = A.detectTransitionSignals(sentence);
		if (!hits.length) return "";
		const words = hits.map((h) => `${h.signalWord} (${TYPE_HE[h.signalType] || h.signalType})`);
		return `🔎 מילות אות: ${words.join(", ")}. ${DIR_HE[A.predictSemanticDirection(sentence)] || ""}`.trim();
	}

	function isWordMistake(target, chosen, right) {
		return !right && typeof target === "string" && typeof chosen === "string" && WORD.test(target.trim()) && WORD.test(chosen.trim()) && target.trim().toLowerCase() !== chosen.trim().toLowerCase();
	}

	function addMistake(list, target, chosen) {
		const next = (Array.isArray(list) ? list : []).concat({ targetWord: target.trim(), chosenDistractor: chosen.trim() });
		return next.length > MAX ? next.slice(next.length - MAX) : next;
	}

	function store() {
		try {
			return root.localStorage || null;
		} catch {
			return null;
		}
	}

	function load() {
		const s = store();
		if (!s) return [];
		try {
			const v = JSON.parse(s.getItem(KEY) || "[]");
			return Array.isArray(v) ? v : [];
		} catch {
			return [];
		}
	}

	function save(list) {
		const s = store();
		if (!s) return;
		try {
			s.setItem(KEY, JSON.stringify(list));
		} catch {}
	}

	function renderDashboard() {
		const doc = root.document;
		const EA = root.ShirAmiramErrorAnalytics;
		const dash = doc && doc.getElementById("dashboard");
		if (!dash || !EA) return;
		let card = doc.getElementById("mistake-types");
		if (!card) {
			card = doc.createElement("div");
			card.id = "mistake-types";
			card.className = "p-3 bg-stage-800 rounded border border-white/5 mb-4";
			const grid = doc.getElementById("metric-cloze");
			const anchor = grid && grid.closest(".grid");
			if (anchor) anchor.after(card);
			else dash.appendChild(card);
		}
		const sum = EA.generateDiagnosticSummary(load());
		card.textContent = "";
		const h = doc.createElement("h3");
		h.className = "text-sm font-bold mb-1";
		h.textContent = "פירוט טעויות לפי סוג";
		const p = doc.createElement("p");
		p.className = "text-xs text-muted";
		p.textContent = sum.total
			? `${sum.total} טעויות במילים · בלבול בחלקי דיבר ${sum.posConfusionPercent}% · מלכודת צליל ${sum.phoneticTrapPercent}%`
			: "עוד אין טעויות במילים לניתוח.";
		const tip = doc.createElement("p");
		tip.className = "text-xs text-indigo-300 mt-1";
		tip.textContent = sum.tipHe;
		// One or two mistakes are not a pattern, so the tip waits for five.
		if (sum.total >= 5) card.append(h, p, tip);
		else card.append(h, p);
	}

	// again: an answer that is shown once more after a refresh was already counted.
	function onAnswer(item, chosen, answer, right, fbEl, again) {
		if (!again && isWordMistake(answer, chosen, right)) {
			save(addMistake(load(), answer, chosen));
			renderDashboard();
		}
		if (!fbEl || !item) return;
		const line = clueLine(item.question || item.q || item.sentence || item.source_sentence);
		if (!line) return;
		// A div, not a p: the theme styles every ".quiz-q p" as the big question text.
		const el = root.document.createElement("div");
		el.className = "quiz-clue text-xs text-indigo-300 mt-1";
		el.textContent = line;
		fbEl.after(el);
	}

	if (root.document) {
		if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", renderDashboard);
		else renderDashboard();
	}

	return { clueLine, isWordMistake, addMistake, onAnswer, renderDashboard, KEY, MAX };
});
