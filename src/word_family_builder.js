((root, factory) => {
	if (typeof module === "object" && module.exports) module.exports = factory();
	else root.ShirAmiramWordFamilyBuilder = factory();
})(typeof self !== "undefined" ? self : this, () => {
	const FAMILIES = Object.freeze([
		{ rootKey: "create", noun: "creation", verb: "create", adjective: "creative", adverb: "creatively" },
		{ rootKey: "decide", noun: "decision", verb: "decide", adjective: "decisive", adverb: "decisively" },
		{ rootKey: "educate", noun: "education", verb: "educate", adjective: "educational", adverb: "educationally" },
		{ rootKey: "act", noun: "action", verb: "act", adjective: "active", adverb: "actively" },
		{ rootKey: "beauty", noun: "beauty", verb: "beautify", adjective: "beautiful", adverb: "beautifully" },
		{ rootKey: "care", noun: "care", verb: "care", adjective: "careful", adverb: "carefully" },
		{ rootKey: "happy", noun: "happiness", verb: "happify", adjective: "happy", adverb: "happily" },
		{ rootKey: "help", noun: "help", verb: "help", adjective: "helpful", adverb: "helpfully" },
		{ rootKey: "inform", noun: "information", verb: "inform", adjective: "informative", adverb: "informatively" },
		{ rootKey: "move", noun: "movement", verb: "move", adjective: "movable", adverb: "movably" },
		{ rootKey: "nation", noun: "nation", verb: "nationalize", adjective: "national", adverb: "nationally" },
		{ rootKey: "organize", noun: "organization", verb: "organize", adjective: "organized", adverb: "organizationally" },
		{ rootKey: "produce", noun: "production", verb: "produce", adjective: "productive", adverb: "productively" },
		{ rootKey: "quick", noun: "quickness", verb: "quicken", adjective: "quick", adverb: "quickly" },
		{ rootKey: "relate", noun: "relation", verb: "relate", adjective: "relative", adverb: "relatively" },
		{ rootKey: "safe", noun: "safety", verb: "save", adjective: "safe", adverb: "safely" },
		{ rootKey: "simple", noun: "simplicity", verb: "simplify", adjective: "simple", adverb: "simply" },
		{ rootKey: "strong", noun: "strength", verb: "strengthen", adjective: "strong", adverb: "strongly" },
		{ rootKey: "success", noun: "success", verb: "succeed", adjective: "successful", adverb: "successfully" },
		{ rootKey: "think", noun: "thought", verb: "think", adjective: "thoughtful", adverb: "thoughtfully" },
		// Families for words in the Amiram list (amiram_vocab_data.js). null: no common form in that part of speech.
		{ rootKey: "achieve", noun: "achievement", verb: "achieve", adjective: "achievable", adverb: null },
		{ rootKey: "adapt", noun: "adaptation", verb: "adapt", adjective: "adaptable", adverb: null },
		{ rootKey: "appropriate", noun: "appropriateness", verb: null, adjective: "appropriate", adverb: "appropriately" },
		{ rootKey: "assume", noun: "assumption", verb: "assume", adjective: null, adverb: null },
		{ rootKey: "benefit", noun: "benefit", verb: "benefit", adjective: "beneficial", adverb: "beneficially" },
		{ rootKey: "challenge", noun: "challenge", verb: "challenge", adjective: "challenging", adverb: null },
		{ rootKey: "communicate", noun: "communication", verb: "communicate", adjective: "communicative", adverb: null },
		{ rootKey: "complex", noun: "complexity", verb: null, adjective: "complex", adverb: null },
		{ rootKey: "conclude", noun: "conclusion", verb: "conclude", adjective: "conclusive", adverb: "conclusively" },
		{ rootKey: "conflict", noun: "conflict", verb: "conflict", adjective: "conflicting", adverb: null },
		{ rootKey: "consequence", noun: "consequence", verb: null, adjective: "consequent", adverb: "consequently" },
		{ rootKey: "considerable", noun: "consideration", verb: "consider", adjective: "considerable", adverb: "considerably" },
		{ rootKey: "consistent", noun: "consistency", verb: null, adjective: "consistent", adverb: "consistently" },
		{ rootKey: "constant", noun: "constancy", verb: null, adjective: "constant", adverb: "constantly" },
		{ rootKey: "constitute", noun: "constitution", verb: "constitute", adjective: "constitutional", adverb: "constitutionally" },
		{ rootKey: "contribute", noun: "contribution", verb: "contribute", adjective: null, adverb: null },
		{ rootKey: "culture", noun: "culture", verb: null, adjective: "cultural", adverb: "culturally" },
		{ rootKey: "define", noun: "definition", verb: "define", adjective: null, adverb: null },
		{ rootKey: "demonstrate", noun: "demonstration", verb: "demonstrate", adjective: "demonstrative", adverb: null },
		{ rootKey: "distinct", noun: "distinction", verb: "distinguish", adjective: "distinct", adverb: "distinctly" },
		{ rootKey: "distribute", noun: "distribution", verb: "distribute", adjective: null, adverb: null },
		{ rootKey: "economy", noun: "economy", verb: "economize", adjective: "economic", adverb: "economically" },
		{ rootKey: "emphasize", noun: "emphasis", verb: "emphasize", adjective: "emphatic", adverb: "emphatically" },
		{ rootKey: "evident", noun: "evidence", verb: null, adjective: "evident", adverb: "evidently" },
		{ rootKey: "expand", noun: "expansion", verb: "expand", adjective: "expansive", adverb: null },
		{ rootKey: "identify", noun: "identification", verb: "identify", adjective: "identifiable", adverb: null },
		{ rootKey: "indicate", noun: "indication", verb: "indicate", adjective: "indicative", adverb: null },
		{ rootKey: "individual", noun: "individuality", verb: null, adjective: "individual", adverb: "individually" },
		{ rootKey: "interpret", noun: "interpretation", verb: "interpret", adjective: null, adverb: null },
		{ rootKey: "invest", noun: "investment", verb: "invest", adjective: null, adverb: null },
		{ rootKey: "legal", noun: "legality", verb: "legalize", adjective: "legal", adverb: "legally" },
		{ rootKey: "legislate", noun: "legislation", verb: "legislate", adjective: "legislative", adverb: null },
		{ rootKey: "major", noun: "majority", verb: null, adjective: "major", adverb: null },
		{ rootKey: "modify", noun: "modification", verb: "modify", adjective: null, adverb: null },
		{ rootKey: "normal", noun: "normality", verb: "normalize", adjective: "normal", adverb: "normally" },
		{ rootKey: "occur", noun: "occurrence", verb: "occur", adjective: null, adverb: null },
		{ rootKey: "participate", noun: "participation", verb: "participate", adjective: null, adverb: null },
		{ rootKey: "positive", noun: "positivity", verb: null, adjective: "positive", adverb: "positively" },
		{ rootKey: "potential", noun: "potential", verb: null, adjective: "potential", adverb: "potentially" },
		{ rootKey: "previous", noun: null, verb: null, adjective: "previous", adverb: "previously" },
		{ rootKey: "primary", noun: null, verb: null, adjective: "primary", adverb: "primarily" },
		{ rootKey: "region", noun: "region", verb: null, adjective: "regional", adverb: "regionally" },
		{ rootKey: "require", noun: "requirement", verb: "require", adjective: null, adverb: null },
		{ rootKey: "respond", noun: "response", verb: "respond", adjective: "responsive", adverb: "responsively" },
		{ rootKey: "significant", noun: "significance", verb: "signify", adjective: "significant", adverb: "significantly" },
		{ rootKey: "accumulate", noun: "accumulation", verb: "accumulate", adjective: null, adverb: null },
		{ rootKey: "adequate", noun: "adequacy", verb: null, adjective: "adequate", adverb: "adequately" },
		{ rootKey: "anticipate", noun: "anticipation", verb: "anticipate", adjective: null, adverb: null },
		{ rootKey: "arbitrary", noun: null, verb: null, adjective: "arbitrary", adverb: "arbitrarily" },
		{ rootKey: "compensate", noun: "compensation", verb: "compensate", adjective: null, adverb: null },
		{ rootKey: "conceive", noun: "conception", verb: "conceive", adjective: "conceivable", adverb: "conceivably" },
		{ rootKey: "conform", noun: "conformity", verb: "conform", adjective: null, adverb: null },
		{ rootKey: "contradict", noun: "contradiction", verb: "contradict", adjective: "contradictory", adverb: null },
		{ rootKey: "deliberate", noun: "deliberation", verb: "deliberate", adjective: "deliberate", adverb: "deliberately" },
		{ rootKey: "deviate", noun: "deviation", verb: "deviate", adjective: null, adverb: null },
		{ rootKey: "diverse", noun: "diversity", verb: "diversify", adjective: "diverse", adverb: null },
		{ rootKey: "emerge", noun: "emergence", verb: "emerge", adjective: "emergent", adverb: null },
		{ rootKey: "empirical", noun: null, verb: null, adjective: "empirical", adverb: "empirically" },
		{ rootKey: "enhance", noun: "enhancement", verb: "enhance", adjective: null, adverb: null },
		{ rootKey: "equivalent", noun: "equivalence", verb: null, adjective: "equivalent", adverb: null },
		{ rootKey: "evaluate", noun: "evaluation", verb: "evaluate", adjective: null, adverb: null },
		{ rootKey: "evolve", noun: "evolution", verb: "evolve", adjective: "evolutionary", adverb: null },
		{ rootKey: "exceed", noun: "excess", verb: "exceed", adjective: "excessive", adverb: "excessively" },
		{ rootKey: "exclude", noun: "exclusion", verb: "exclude", adjective: "exclusive", adverb: "exclusively" },
		{ rootKey: "explicit", noun: null, verb: null, adjective: "explicit", adverb: "explicitly" },
		{ rootKey: "facilitate", noun: "facilitation", verb: "facilitate", adjective: null, adverb: null },
		{ rootKey: "fluctuate", noun: "fluctuation", verb: "fluctuate", adjective: null, adverb: null },
		{ rootKey: "illustrate", noun: "illustration", verb: "illustrate", adjective: "illustrative", adverb: null },
		{ rootKey: "inevitable", noun: "inevitability", verb: null, adjective: "inevitable", adverb: "inevitably" },
		{ rootKey: "inherent", noun: null, verb: null, adjective: "inherent", adverb: "inherently" },
		{ rootKey: "innovate", noun: "innovation", verb: "innovate", adjective: "innovative", adverb: null },
		{ rootKey: "integrate", noun: "integration", verb: "integrate", adjective: null, adverb: null },
		{ rootKey: "interact", noun: "interaction", verb: "interact", adjective: "interactive", adverb: "interactively" },
		{ rootKey: "intervene", noun: "intervention", verb: "intervene", adjective: null, adverb: null },
		{ rootKey: "justify", noun: "justification", verb: "justify", adjective: "justifiable", adverb: null },
		{ rootKey: "maintain", noun: "maintenance", verb: "maintain", adjective: null, adverb: null },
		{ rootKey: "mutual", noun: null, verb: null, adjective: "mutual", adverb: "mutually" },
		{ rootKey: "objective", noun: "objectivity", verb: null, adjective: "objective", adverb: "objectively" },
		{ rootKey: "perceive", noun: "perception", verb: "perceive", adjective: "perceptive", adverb: null },
		{ rootKey: "persist", noun: "persistence", verb: "persist", adjective: "persistent", adverb: "persistently" },
		{ rootKey: "precise", noun: "precision", verb: null, adjective: "precise", adverb: "precisely" },
		{ rootKey: "predominant", noun: "predominance", verb: "predominate", adjective: "predominant", adverb: "predominantly" },
		{ rootKey: "promote", noun: "promotion", verb: "promote", adjective: null, adverb: null },
		{ rootKey: "pursue", noun: "pursuit", verb: "pursue", adjective: null, adverb: null },
		{ rootKey: "rational", noun: "rationality", verb: "rationalize", adjective: "rational", adverb: "rationally" },
		{ rootKey: "regulate", noun: "regulation", verb: "regulate", adjective: "regulatory", adverb: null },
		{ rootKey: "collaborate", noun: "collaboration", verb: "collaborate", adjective: "collaborative", adverb: "collaboratively" },
		{ rootKey: "constrain", noun: "constraint", verb: "constrain", adjective: null, adverb: null },
		{ rootKey: "contemplate", noun: "contemplation", verb: "contemplate", adjective: "contemplative", adverb: null },
		{ rootKey: "corroborate", noun: "corroboration", verb: "corroborate", adjective: null, adverb: null },
		{ rootKey: "diligent", noun: "diligence", verb: null, adjective: "diligent", adverb: "diligently" },
		{ rootKey: "disseminate", noun: "dissemination", verb: "disseminate", adjective: null, adverb: null },
		{ rootKey: "exacerbate", noun: "exacerbation", verb: "exacerbate", adjective: null, adverb: null },
		{ rootKey: "indifferent", noun: "indifference", verb: null, adjective: "indifferent", adverb: "indifferently" },
		{ rootKey: "lucid", noun: "lucidity", verb: null, adjective: "lucid", adverb: "lucidly" },
		{ rootKey: "meticulous", noun: null, verb: null, adjective: "meticulous", adverb: "meticulously" },
		{ rootKey: "futile", noun: "futility", verb: null, adjective: "futile", adverb: null },
		{ rootKey: "coerce", noun: "coercion", verb: "coerce", adjective: "coercive", adverb: null },
	]);

	function getWordFamily(word) {
		if (typeof word !== "string" || !word.trim()) return null;
		const w = word.toLowerCase().trim();
		for (const f of FAMILIES) {
			if (
				f.rootKey === w ||
				f.noun === w ||
				f.verb === w ||
				f.adjective === w ||
				f.adverb === w
			) {
				return { ...f };
			}
		}
		return null;
	}

	function derivePartOfSpeech(word, targetPOS) {
		const fam = getWordFamily(word);
		if (!fam) return null;
		const key = String(targetPOS || "").toLowerCase();
		if (key === "noun") return fam.noun;
		if (key === "verb") return fam.verb;
		if (key === "adjective") return fam.adjective;
		if (key === "adverb") return fam.adverb;
		return null;
	}

	return { FAMILIES, getWordFamily, derivePartOfSpeech };
});
