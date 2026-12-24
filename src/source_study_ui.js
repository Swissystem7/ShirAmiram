// Quiz and podcast from a source: turns the reading passage on screen (amiram_reading_data.js) into a
// short fill-in quiz on its target words and a "podcast" script read aloud by the browser's own
// SpeechSynthesis (no paid voice, no key). It watches #rc-passage-body like reading_pace_ui.js does.
((root, factory) => {
	if (typeof module === "object" && module.exports) module.exports = factory(root);
	else root.ShirAmiramSourceStudy = factory(root);
})(typeof self !== "undefined" ? self : this, (root) => {
	const BLANK = "_____";

	function sentencesOf(passage) {
		const out = [];
		for (const p of (passage && passage.paragraphs) || []) {
			for (const s of String(p).split(/(?<=[.!?])\s+/)) if (s.trim()) out.push(s.trim());
		}
		return out;
	}

	function wordRe(word) {
		return new RegExp(`\\b${String(word).replace(/[^\w-]/g, "")}\\w*\\b`, "i");
	}

	// One question per target word that appears in a sentence: the sentence with the word blanked, the
	// word and up to three other target words of the same passage as options (alphabetical, so stable).
	function buildQuiz(passage, max = 4) {
		const words = ((passage && passage.target_vocab) || []).filter(Boolean);
		const sentences = sentencesOf(passage);
		const quiz = [];
		words.forEach((word, i) => {
			if (quiz.length >= max) return;
			const re = wordRe(word);
			const sentence = sentences.find((s) => re.test(s));
			if (!sentence) return;
			const others = words.filter((w) => w !== word);
			const distractors = [1, 2, 3].map((k) => others[(i + k - 1) % others.length]).filter(Boolean);
			const options = [...new Set([word, ...distractors])].sort();
			quiz.push({ word, prompt: sentence.replace(re, BLANK), options, answer: word });
		});
		return quiz;
	}

	function translationOf(word, vocab) {
		const hit = (vocab || []).find((v) => v && String(v.word).toLowerCase() === String(word).toLowerCase());
		return hit ? hit.hebrew_translation || hit.translation || "" : "";
	}

	// The podcast: a Hebrew opening, the passage in English, then the target words with their Hebrew meaning.
	function buildPodcast(passage, vocab) {
		if (!passage) return [];
		const segs = [{ lang: "he-IL", text: `פרק קצר: ${passage.hebrew_title || passage.title || "קטע קריאה"}` }];
		if (passage.title) segs.push({ lang: "en-US", text: passage.title });
		for (const p of passage.paragraphs || []) segs.push({ lang: "en-US", text: String(p) });
		const words = (passage.target_vocab || []).slice(0, 6);
		if (words.length) {
			segs.push({ lang: "he-IL", text: "מילים לזכור מהקטע:" });
			for (const w of words) {
				segs.push({ lang: "en-US", text: w });
				const tr = translationOf(w, vocab);
				if (tr) segs.push({ lang: "he-IL", text: tr });
			}
		}
		return segs;
	}

	// Queues every segment; returns false when the browser has no speech synthesis.
	function playPodcast(segs, synth = root.speechSynthesis, Utter = root.SpeechSynthesisUtterance) {
		if (!synth || typeof Utter !== "function" || !segs.length) return false;
		synth.cancel();
		for (const s of segs) {
			const u = new Utter(s.text);
			u.lang = s.lang;
			u.rate = s.lang === "en-US" ? 0.9 : 1;
			synth.speak(u);
		}
		return true;
	}

	function scoreLineHe(right, total) {
		if (!total) return "";
		if (right === total) return `כל הכבוד! ${right} מתוך ${total} נכונות.`;
		return `${right} מתוך ${total} נכונות. כדאי לקרוא שוב את הקטע ולנסות שוב.`;
	}

	function currentPassage(doc) {
		const data = root.AMIRAM_READING_DATA || [];
		const title = doc.getElementById("rc-passage-title");
		const t = title ? String(title.textContent || "").trim() : "";
		return data.find((p) => p.title === t) || null;
	}

	function btn(doc, text, label) {
		const b = doc.createElement("button");
		b.type = "button";
		b.className = "px-3 rounded bg-stage-800 text-indigo-300";
		b.style.minHeight = "44px";
		b.textContent = text;
		if (label) b.setAttribute("aria-label", label);
		return b;
	}

	function renderQuiz(doc, box, passage) {
		const quiz = buildQuiz(passage);
		box.textContent = "";
		const status = doc.createElement("p");
		status.setAttribute("role", "status");
		status.className = "text-xs text-muted";
		let right = 0;
		let done = 0;
		quiz.forEach((q, qi) => {
			const group = doc.createElement("div");
			group.setAttribute("role", "group");
			group.setAttribute("aria-label", `שאלה ${qi + 1}`);
			group.className = "flex flex-wrap items-center gap-2";
			const p = doc.createElement("p");
			p.dir = "ltr";
			p.textContent = `${qi + 1}. ${q.prompt}`;
			group.append(p);
			for (const opt of q.options) {
				const b = btn(doc, opt);
				b.dir = "ltr";
				b.onclick = () => {
					for (const o of group.querySelectorAll("button")) o.disabled = true;
					const ok = opt === q.answer;
					if (ok) right += 1;
					done += 1;
					b.textContent = `${opt} ${ok ? "✓" : "✗"}`;
					if (root.ShirAmiramProgressUI) root.ShirAmiramProgressUI.onAnswer(ok);
					status.textContent = ok ? "נכון!" : `התשובה: ${q.answer}`;
					if (done === quiz.length) status.textContent = scoreLineHe(right, quiz.length);
				};
				group.append(b);
			}
			box.append(group);
		});
		box.append(status);
	}

	function attach(doc) {
		const body = doc && doc.getElementById("rc-passage-body");
		if (!body || typeof MutationObserver === "undefined") return;
		let bar = null;
		let pending = false;
		function reset() {
			pending = false;
			const passage = currentPassage(doc);
			if (!passage) return;
			if (!bar) {
				bar = doc.createElement("section");
				bar.id = "rc-source-study";
				bar.setAttribute("aria-label", "חידון ופודקאסט מהקטע");
				bar.className = "space-y-2 text-xs";
				body.after(bar);
			}
			bar.textContent = "";
			const row = doc.createElement("div");
			row.className = "flex flex-wrap items-center gap-2";
			const quizBox = doc.createElement("div");
			quizBox.className = "space-y-2";
			const qb = btn(doc, "📝 חידון קצר מהקטע");
			qb.onclick = () => renderQuiz(doc, quizBox, passage);
			const pb = btn(doc, "🎧 פודקאסט מהקטע", "השמעת הקטע והמילים כפודקאסט");
			const sb = btn(doc, "⏹ עצור", "עצירת הפודקאסט");
			sb.onclick = () => root.speechSynthesis && root.speechSynthesis.cancel();
			pb.onclick = () => {
				if (!playPodcast(buildPodcast(passage, root.AMIRAM_VOCAB_DATA))) pb.textContent = "הדפדפן לא תומך בהקראה";
			};
			row.append(qb, pb, sb);
			bar.append(row, quizBox);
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

	return { buildQuiz, buildPodcast, playPodcast, scoreLineHe, sentencesOf, BLANK };
});
