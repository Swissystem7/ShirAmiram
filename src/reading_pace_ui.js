// Reading pace: times how long the learner takes to read a reading-comprehension passage and shows
// words per minute with a short Hebrew tip (reading_speed_calculator.js). Kept out of index.html so the
// page stays under its size budget; it watches #rc-passage-body, which index.html fills.
((root, factory) => {
	if (typeof module === "object" && module.exports) module.exports = factory(root);
	else root.ShirAmiramReadingPace = factory(root);
})(typeof self !== "undefined" ? self : this, (root) => {
	const TIP_HE = {
		TOO_SLOW: "קצב איטי. במבחן כדאי לנסות לקרוא מעט מהר יותר.",
		OPTIMAL_PACING: "קצב טוב, מתאים למבחן.",
		FAST: "קצב מהיר. כדאי לבדוק שלא פספסתם פרטים.",
		RUSHED: "מהר מדי. כדאי לקרוא שוב בעיון.",
	};

	function calc() {
		return root.ShirAmiramReadingSpeedCalculator || (typeof require === "function" ? require("./reading_speed_calculator.js") : null);
	}

	function wordsIn(text) {
		const t = typeof text === "string" ? text.trim() : "";
		// Count only tokens with letters, so the passage line numbers are left out.
		return t ? t.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length : 0;
	}

	function paceLineHe(words, seconds) {
		const C = calc();
		if (!C) return "";
		const wpm = C.calculateWPM(words, seconds);
		if (!wpm) return "";
		const { tier } = C.classifyPacingTier(wpm);
		return `${wpm} מילים לדקה. ${TIP_HE[tier]}`;
	}

	function estimateLineHe(text) {
		const C = calc();
		if (!C) return "";
		const secs = C.estimateReadingTimeSeconds(text, 140);
		if (!secs) return "";
		return `זמן קריאה משוער: כ-${Math.max(1, Math.round(secs / 60))} דק׳`;
	}

	function attach(doc) {
		const body = doc && doc.getElementById("rc-passage-body");
		if (!body || typeof MutationObserver === "undefined") return;
		let box = null;
		let start = 0;
		let words = 0;
		let last = "";
		let pending = false;
		function reset() {
			pending = false;
			const text = body.innerText || body.textContent || "";
			if (!text.trim() || text === last) return;
			last = text;
			words = wordsIn(text);
			start = Date.now();
			if (!box) {
				box = doc.createElement("div");
				box.id = "rc-pace";
				box.className = "flex flex-wrap items-center gap-2 text-xs text-muted";
				body.after(box);
			}
			box.textContent = "";
			const est = doc.createElement("span");
			est.textContent = estimateLineHe(text);
			const btn = doc.createElement("button");
			btn.type = "button";
			btn.className = "px-3 rounded bg-stage-800 text-indigo-300";
			btn.style.minHeight = "44px";
			btn.textContent = "סיימתי לקרוא";
			btn.onclick = () => {
				const line = doc.createElement("span");
				line.className = "text-indigo-300";
				line.textContent = paceLineHe(words, (Date.now() - start) / 1000);
				btn.replaceWith(line);
			};
			box.append(est, btn);
		}
		new MutationObserver(() => {
			if (pending) return;
			pending = true;
			setTimeout(reset, 0);
		}).observe(body, { childList: true });
	}

	if (root.document) {
		if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", () => attach(root.document));
		else attach(root.document);
	}

	return { wordsIn, paceLineHe, estimateLineHe, TIP_HE };
});
