// "What's next" card: after each answer or flashcard review, suggests the next best step from the
// learner's local progress (progress_tracker.js state). Shown at the end of the screen in use.
((root, factory) => {
	if (typeof module === "object" && module.exports) module.exports = factory(root);
	else root.ShirAmiramNextAction = factory(root);
})(typeof self !== "undefined" ? self : this, (root) => {
	const STEPS = {
		start: ["quiz", "quiz-mode-quick", "מבחן רמה", "12 שאלות, מהקל לקשה, כדי לדעת מאיפה מתחילים."],
		review: ["flashcards", "", "חזרה בכרטיסיות", "יש כמה טעויות לאחרונה. חזרה קצרה תחזק את המילים."],
		reading: ["quiz", "exam-type-reading", "קטע קריאה", "הולך לך טוב! זה הזמן לקטע קריאה אמיתי."],
		daily: ["quiz", "", "תרגול יומי קצר", "עוד לא תרגלת היום. כמה שאלות ישמרו על הרצף."],
		game: ["alias", "", "משחק מילים", "גיוון קטן: משחק מילים על אותו אוצר מילים."],
	};

	function pick(s, today) {
		const n = (s && s.answered) || 0;
		const acc = n ? s.correct / n : 0;
		if (!n) return "start";
		if (n >= 5 && acc < 0.6) return "review";
		if ((s.run || 0) >= 5 || (n >= 20 && acc >= 0.8)) return "reading";
		if (!(s.days || {})[today]) return "daily";
		return "game";
	}

	function nextAction(s, today) {
		const [tab, sub, title, why] = STEPS[pick(s, today)];
		return { tab, sub, title, why };
	}

	function show(doc) {
		const P = root.ShirAmiramProgress;
		const sec = doc.querySelector(".tab-content:not(.hidden)");
		// Nothing pulls the learner out of a running timed exam.
		if (!P || !sec || (doc.body && doc.body.classList.contains("is-exam"))) return;
		const a = nextAction(P.load() || P.emptyState(), P.localISODate(new Date()));
		let card = doc.getElementById("next-action");
		if (!card) {
			card = doc.createElement("aside");
			card.id = "next-action";
			card.className = "mt-4 p-3 rounded-lg bg-stage-900 border border-indigo-500/30 text-sm";
			card.setAttribute("aria-live", "polite");
			card.setAttribute("aria-label", "הצעד הבא");
		}
		card.textContent = "";
		const h = doc.createElement("p");
		h.className = "font-bold text-indigo-300";
		h.textContent = `הצעד הבא: ${a.title}`;
		const p = doc.createElement("p");
		p.className = "text-xs text-muted";
		p.textContent = a.why;
		const b = doc.createElement("button");
		b.type = "button";
		b.className = "px-3 rounded bg-stage-800 text-indigo-300";
		b.style.minHeight = "44px";
		b.textContent = `${a.title} ←`;
		b.onclick = () => {
			const t = doc.querySelector(`[data-tab="${a.tab}"]`);
			if (t) t.click();
			const s = a.sub && doc.getElementById(a.sub);
			if (s) s.click();
		};
		card.append(h, p, b);
		sec.append(card);
	}

	function hook(doc) {
		const UI = root.ShirAmiramProgressUI;
		if (!UI) return;
		for (const k of ["onAnswer", "onReview"]) {
			const orig = UI[k];
			if (typeof orig === "function")
				UI[k] = function (...args) {
					const r = orig.apply(this, args);
					setTimeout(() => show(doc), 0);
					return r;
				};
		}
		show(doc);
	}

	// Like progress_ui.js: when deferred, wait for the page's own DOMContentLoaded start-up.
	const doc = root.document;
	if (doc) {
		if (doc.readyState === "loading" || (doc.currentScript && doc.currentScript.defer)) doc.addEventListener("DOMContentLoaded", () => hook(doc));
		else hook(doc);
	}

	return { nextAction, show, STEPS };
});
