// ShirAmiram — Suno Lyrics & Prompt Engine (Deterministic Local Generator)
((root, factory) => {
	if (typeof module === "object" && module.exports) {
		module.exports = factory();
	} else {
		root.ShirAmiramSuno = factory();
	}
})(typeof self !== "undefined" ? self : this, () => {
	const THEMES = [
		{
			genre: "Upbeat Synthpop",
			bpm: 120,
			vibe: "energetic, catchy synth leads, crisp electronic drums",
		},
		{
			genre: "Indie Folk Acoustic",
			bpm: 95,
			vibe: "warm acoustic guitar, gentle percussion, heartfelt harmonies",
		},
		{
			genre: "Modern Alt-Rock",
			bpm: 130,
			vibe: "driving electric bass, soaring guitars, punchy drums",
		},
		{
			genre: "Lo-Fi Chillhop",
			bpm: 85,
			vibe: "mellow rhodes piano, vinyl crackle, laid-back groove",
		},
		{
			genre: "Cinematic Orchestral Pop",
			bpm: 110,
			vibe: "stirring strings, grand piano, building emotional crescendo",
		},
		{
			genre: "Retro 80s City Pop",
			bpm: 118,
			vibe: "funky bassline, brass hits, nostalgic city groove",
		},
	];

	// A word never goes into a line on its own. It goes in inside a phrase that is
	// already correct English for that word, and the line is written for that kind
	// of phrase. "*" is the word itself; it is printed as [WORD].
	//   verb  do       what we do       "* our goals"        after we / to / let's
	//         avoid    what we don't    "* the limit"        after never / don't
	//         happens  its own subject  "the stars *"        after when / while
	//   noun, adjective  good / bad     "a fair *", "a * clue"   after about / past
	// A verb that needs an object has one here, and so do articles and a/an.
	const PHRASES = {
		verb: {
			do: {
				achieve: "* our goals",
				adapt: "* to the change",
				affect: "* the way they feel",
				communicate: "* with a smile",
				conclude: "* the meeting",
				conduct: "* a careful test",
				contribute: "* our time",
				create: "* a work of art",
				define: "* the word",
				demonstrate: "* our strength",
				derive: "* some joy from the work",
				distribute: "* the bread",
				emphasize: "* the good",
				ensure: "* a safe return",
				estimate: "* the cost",
				expand: "* the team",
				focus: "* on one thing",
				generate: "* more power",
				identify: "* the stars",
				interpret: "* the dream",
				invest: "* in tomorrow",
				legislate: "* for change",
				modify: "* the plan",
				obtain: "* the key",
				participate: "* in the dance",
				proceed: "* through the gate",
				respond: "* to the call",
				advocate: "* equal rights",
				amend: "* the law",
				anticipate: "* the storm",
				attain: "* a higher rank",
				cease: "* the endless war",
				clarify: "* the point",
				compensate: "* for the damage",
				conceive: "* a daring plan",
				enable: "* our friends to succeed",
				encounter: "* new friends",
				enhance: "* the view",
				evaluate: "* the risk",
				facilitate: "* the talks",
				illustrate: "* a story",
				innovate: "* without fear",
				integrate: "* the old with the new",
				interact: "* with the crowd",
				intervene: "* in the quarrel",
				justify: "* our choice",
				maintain: "* a steady pace",
				mediate: "* the dispute",
				offset: "* the loss",
				orient: "* the map to the north",
				perceive: "* the difference",
				persist: "* in spite of doubt",
				promote: "* a healthy life",
				pursue: "* a dream",
				quote: "* the poet",
				refine: "* our skills",
				regulate: "* the heat",
				allocate: "* the funds",
				arbitrate: "* the case",
				augment: "* the budget",
				bolster: "* their spirits",
				circumscribe: "* the power of kings",
				collaborate: "* as equals",
				contemplate: "* the future",
				corroborate: "* the story",
				curtail: "* the waste",
				decipher: "* the code",
				delineate: "* the borders",
				deter: "* the thieves",
				disseminate: "* the news",
				elicit: "* a smile",
				elucidate: "* the theory",
				emulate: "* our heroes",
				engender: "* trust",
				exonerate: "* the innocent",
				foster: "* a love of books",
			},
			avoid: {
				assume: "* the worst",
				consume: "* too much too fast",
				injure: "* a friend",
				neglect: "* the ones we love",
				conform: "* to the crowd",
				contradict: "* the facts",
				deviate: "* from the path",
				equate: "* wealth with joy",
				exceed: "* the limit",
				exclude: "* a newcomer",
				exploit: "* the weak",
				presume: "* that all is lost",
				coerce: "* a witness",
				condone: "* a cruel act",
				constrain: "* a curious mind",
				deprecate: "* a friend's advice",
				deride: "* a beginner",
				exacerbate: "* the pain",
			},
			happens: {
				collapse: "the old walls *",
				constitute: "four small notes * a tune",
				indicate: "the signs * a change",
				occur: "strange things *",
				require: "big dreams * patience",
				accumulate: "the debts *",
				cohere: "the arguments *",
				complement: "our voices * each other",
				decline: "the profits *",
				denote: "red lights * a warning",
				depict: "the paintings * the sea",
				diminish: "our fears *",
				displace: "the floods * the people",
				emerge: "the stars *",
				erode: "the waves * the cliffs",
				evolve: "old languages *",
				fluctuate: "the prices *",
				coalesce: "the scattered crowds *",
				debilitate: "the fevers * the body",
				desiccate: "the desert winds * the fields",
				enervate: "the heat waves * the town",
			},
		},
		noun: {
			good: {
				approach: "a brand-new *",
				attitude: "a hopeful *",
				authority: "the * to lead",
				benefit: "the * of sleep",
				category: "a * of our own",
				challenge: "a worthy *",
				community: "a caring *",
				concept: "a simple *",
				consent: "their written *",
				context: "the proper *",
				contract: "a fair *",
				credit: "the * you deserve",
				culture: "a * full of music",
				data: "the survey *",
				design: "a modern *",
				economy: "a growing *",
				element: "a missing *",
				environment: "a clean *",
				expert: "a trusted *",
				factor: "the deciding *",
				feature: "a striking *",
				function: "the * of the heart",
				impact: "a lasting *",
				individual: "a brave *",
				instance: "a rare * of luck",
				institute: "a science *",
				item: "every * on the list",
				journal: "a private *",
				method: "a clever *",
				period: "a * of peace",
				policy: "a fairer *",
				potential: "our hidden *",
				principle: "a guiding *",
				process: "a gradual *",
				range: "a wide * of colors",
				region: "a mountain *",
				research: "the latest *",
				role: "a leading *",
				section: "the opening *",
				aspect: "every * of the plan",
				commodity: "a precious *",
				domain: "a new * of science",
				draft: "the first * of the letter",
				duration: "the * of the film",
				estate: "a grand old *",
				framework: "a solid *",
				hypothesis: "a bold *",
				incentive: "a strong *",
				infrastructure: "better *",
				insight: "a sudden *",
				objective: "a common *",
				paradigm: "a whole new *",
				perspective: "a fresh *",
				proportion: "a large * of the votes",
				aggregate: "the * of all our scores",
				anomaly: "a curious *",
				antiquity: "the treasures of *",
				brevity: "the beauty of *",
				catalyst: "a * for change",
				connoisseur: "a * of fine art",
				consensus: "a broad *",
				deference: "our * to the elders",
			},
			bad: {
				circumstance: "a cruel *",
				conflict: "a bitter *",
				consequence: "a painful *",
				issue: "an urgent *",
				labor: "months of hard *",
				hierarchy: "a rigid *",
				ideology: "a harmful *",
				notion: "a foolish *",
				conjecture: "a baseless *",
				dearth: "a * of rain",
				demise: "the slow * of hope",
				dichotomy: "a false *",
				discrepancy: "a strange *",
			},
		},
		adjective: {
			good: {
				annual: "an * parade",
				apparent: "an * change",
				appropriate: "the * words",
				available: "the last * seat",
				complex: "a * puzzle",
				considerable: "a * prize",
				consistent: "a * beat",
				constant: "a * rhythm",
				distinct: "a * voice",
				evident: "an * joy",
				final: "the * chapter",
				fundamental: "a * right",
				initial: "the * spark",
				legal: "some * advice",
				major: "a * discovery",
				normal: "a * afternoon",
				positive: "a * sign",
				previous: "the * page",
				primary: "the * reason",
				significant: "a * step",
				adequate: "an * answer",
				comprehensive: "a * guide",
				concurrent: "two * events",
				crucial: "a * clue",
				deliberate: "a * choice",
				discrete: "three * stages",
				diverse: "a * crowd",
				domestic: "a * flight",
				empirical: "some * proof",
				equivalent: "an * amount",
				ethnic: "a traditional * dance",
				explicit: "an * instruction",
				finite: "a * set of rules",
				implicit: "an * promise",
				intrinsic: "an * value",
				mutual: "our * respect",
				parallel: "two * roads",
				precise: "a * measurement",
				predominant: "the * color",
				preliminary: "a * sketch",
				prior: "some * experience",
				prospective: "a * buyer",
				radical: "a * idea",
				rational: "a * argument",
				adjacent: "the * room",
				cognizant: "a leader * of the risks",
				commensurate: "a wage * with the skill",
				compelling: "a * story",
				conducive: "a place * to study",
				conspicuous: "a * red coat",
				contingent: "a plan * on the weather",
				diffident: "a * young singer",
				diligent: "a * student",
				discerning: "a * eye",
				divergent: "two * paths",
				eclectic: "an * mix of styles",
				efficacious: "an * cure",
				elusive: "an * butterfly",
				ephemeral: "an * rainbow",
				esoteric: "an * book",
				exemplary: "an * leader",
				fastidious: "a * cleaner",
				feasible: "a * solution",
				fortuitous: "a * meeting",
				gregarious: "a * friend",
				imperative: "an * duty",
				incisive: "an * question",
				incongruous: "an * pair of shoes",
				ineffable: "an * beauty",
				ingenuous: "an * smile",
				innocuous: "an * remark",
				insatiable: "an * hunger to learn",
				intrepid: "an * explorer",
				judicious: "a * choice",
				lucid: "a * explanation",
				meticulous: "a * plan",
			},
			bad: {
				ambiguous: "an * reply",
				arbitrary: "an * rule",
				consequent: "the storm and the * delay",
				inevitable: "an * goodbye",
				inherent: "the * risk",
				ongoing: "an * investigation",
				passive: "a * way of life",
				concomitant: "fame and its * stress",
				contentious: "a * debate",
				cursory: "a * glance",
				daunting: "a * task",
				detrimental: "a * habit",
				discordant: "a * note",
				divisive: "a * speech",
				dogmatic: "a * teacher",
				equivocal: "an * answer",
				erratic: "an * driver",
				expedient: "an * shortcut",
				fallacious: "a * claim",
				formidable: "a * opponent",
				frivolous: "a * complaint",
				futile: "a * argument",
				garrulous: "a * barber",
				hackneyed: "a * phrase",
				haphazard: "a * pile of books",
				impetuous: "an * decision",
				implausible: "an * excuse",
				inadvertent: "an * mistake",
				indifferent: "a world * to pain",
				indolent: "an * worker",
				inscrutable: "an * stare",
				insidious: "an * disease",
				mundane: "a * routine",
			},
		},
		conjunction: {
			good: {
				albeit: "a slow, * steady, climb",
			},
		},
	};

	// Lines by rhyme. Every couplet takes both of its lines from one group. "{}" is
	// where the phrase goes, and the key says which kind of phrase fits there.
	//   any     a phrase that only names the word: 'the verb "to [ALLOT]"'
	//   adverb  the bare adverb, between the subject and the verb
	//   plain   no word
	const RHYMES = [
		// -ight
		{
			do: [
				"We will {} before the end of night",
				"Together we can {} and feel all right",
				"Step by step we {} and get it right",
				"Give us a chance to {} by morning light",
			],
			avoid: [
				"We will never {} to win a fight",
				"If you ever {}, it won't feel right",
			],
			happens: [
				"When {}, we keep our hopes in sight",
				"As {}, we hold each other tight",
			],
			good: [
				"We went looking for {} last night",
				"I wrote about {} by candlelight",
				"We think of {} and smile tonight",
				"You described {} in the evening light",
			],
			bad: [
				"We walked away from {} that night",
				"I am so tired of {} tonight",
				"Take my hand, we'll face {} and hold on tight",
			],
			any: [
				"We sing about {} tonight",
				"I wrote down {} in black and white",
			],
			adverb: [
				"We {} sing until the morning light",
				"The music {} makes the evening bright",
			],
			plain: [
				"The city hums below in silver light",
				"The window glows, the stars are out tonight",
				"There is a train that travels through the night",
				"The hill is steep, but still it feels all right",
				"The moon is like a lantern, round and white",
				"And every little worry takes its flight",
			],
		},
		// -ay
		{
			do: [
				"We learn to {} a little more each day",
				"Come on, let's {} and find a better way",
				"It takes some nerve to {}, that's what they say",
				"When we {}, our doubts all fade away",
			],
			avoid: [
				"It's wrong to {}, whatever people say",
				"We made a promise not to {} today",
			],
			happens: [
				"When {}, we find another way",
				"While {}, the music starts to play",
			],
			good: [
				"We talked about {} the other day",
				"We heard about {} along the way",
				"Somebody told us about {} today",
				"I still remember {} from yesterday",
			],
			bad: [
				"We've had enough of {} today",
				"We turned our backs on {} and walked away",
				"It's hard to deal with {} every day",
			],
			any: [
				"We learn about {} today",
				"Let's sing about {} along the way",
			],
			adverb: [
				"We {} find the words we want to say",
				"The band {} begins to play",
			],
			plain: [
				"The market fills with voices through the day",
				"The clouds move on, the sky is blue and gray",
				"A little bird is singing on the way",
				"The radio is on, the children play",
				"And all the heavy clouds have blown away",
				"The streets wake up to meet another day",
			],
		},
		// -ound
		{
			do: [
				"We'll {} and turn this whole thing around",
				"It feels so good to {} and stand our ground",
				"Let's {} together to that steady sound",
				"This is our time to {}, so gather round",
			],
			avoid: [
				"Don't ever {}, just stand your ground",
				"Let's not {} when nobody's around",
			],
			happens: [
				"When {}, we gather round",
				"Each time that {}, we stand our ground",
			],
			good: [
				"We asked about {} and looked around",
				"They sang of {}, what a joyful sound",
				"You mentioned {} as we gathered round",
				"We dreamed about {} without a sound",
			],
			bad: [
				"We left {} behind without a sound",
				"We got past {} and stood our ground",
				"We said goodbye to {} and turned around",
			],
			any: [
				"We sing about {} and love the sound",
				"We talked about {} as we walked around",
			],
			adverb: [
				"We {} turn the music up and dance around",
				"The drummer {} makes a happy sound",
			],
			plain: [
				"The wheels of every taxi spin around",
				"The summer rain is tapping on the ground",
				"An open window lets in every sound",
				"The subway sings its song deep underground",
				"The leaves are dancing as they touch the ground",
				"And what was lost is waiting to be found",
			],
		},
		// -ong
		{
			do: [
				"We {} and we sing along",
				"We try to {} and it makes us strong",
				"Let's {} together, it won't take long",
				"We're here to {}, that's why we wrote this song",
			],
			avoid: [
				"We know that to {} is always wrong",
				"Why would you {}? You've known better all along",
			],
			happens: [
				"When {}, we stay strong",
				"While {}, we hum a quiet song",
			],
			good: [
				"We put {} into a song",
				"We talked about {} all day long",
				"You wrote about {}, so I sang along",
				"We hum a tune about {} all along",
			],
			bad: [
				"We lived with {} for far too long",
				"To stand up to {}, you must be strong",
				"We put up with {} all along",
			],
			any: [
				"We made a rhyme about {} for this song",
				"Let's talk about {} and sing along",
			],
			adverb: [
				"We {} clap our hands and sing along",
				"The crowd {} joins us for another song",
			],
			plain: [
				"The night is young, the summer days are long",
				"Somebody in the back row hums along",
				"The river knows the words to every song",
				"Your hand in mine, I know where I belong",
				"The bridge is old, but it is wide and strong",
				"And no one has to tell us we belong",
			],
		},
		// -ore
		{
			do: [
				"We're going to {} like never before",
				"Each time we {}, we learn a little more",
				"We work to {} and open up the door",
				"Nobody has tried to {} like this before",
			],
			avoid: [
				"We're never going to {} anymore",
				"If they {}, we show them to the door",
			],
			happens: [
				"When {}, we are ready for more",
				"If {}, we will see what lies in store",
			],
			good: [
				"We sang about {} on the kitchen floor",
				"Tell me about {} once more",
				"We had never thought about {} before",
				"You told me about {} down by the shore",
			],
			bad: [
				"We don't have time for {} anymore",
				"We left {} at the door",
				"We have dealt with {} before",
			],
			any: [
				"Let's sing about {} once more",
				"We had never sung about {} before",
			],
			adverb: [
				"We {} dance across the wooden floor",
				"The singer {} asks the crowd for more",
			],
			plain: [
				"The waves are rolling gently to the shore",
				"There's always someone knocking at the door",
				"Our footsteps keep the rhythm on the floor",
				"The sea is calm, the gulls begin to soar",
				"We've never seen a sky like this before",
				"The sun has put a ribbon on the floor",
			],
		},
		// -ine
		{
			do: [
				"We're going to {}, and we'll do just fine",
				"When we {}, we watch the whole world shine",
				"Let's {} together, your hand in mine",
				"We learn to {} by reading every sign",
			],
			avoid: [
				"Please never {}, dear friend of mine",
				"To {} would surely cross the line",
			],
			happens: [
				"When {}, we wait for the sun to shine",
				"As {}, we sing one more line",
			],
			good: [
				"I read about {}, line by line",
				"You told me about {}, old friend of mine",
				"Thinking about {} makes my eyes shine",
				"We sang about {} and we felt fine",
			],
			bad: [
				"We made it past {} and we feel fine",
				"I won't put up with {}, friend of mine",
				"When faced with {}, we hold the line",
			],
			any: [
				"We sing about {}, line by line",
				"I thought about {} in the bright sunshine",
			],
			adverb: [
				"We {} learn the lyrics line by line",
				"The morning sun {} starts to shine",
			],
			plain: [
				"The laundry dances brightly on the line",
				"We share a slice of bread, and all is fine",
				"The sun is up, the day is yours and mine",
				"The neon letters flicker on the sign",
				"The harbor and the rooftops start to shine",
				"The air is sweet with orange and with pine",
			],
		},
		// -ow
		{
			do: [
				"We're ready to {}, so here we go",
				"We {}, and now our faces glow",
				"We want to {} and let the whole world know",
				"We take our time to {}, nice and slow",
			],
			avoid: [
				"It never helps to {}, as we all know",
				"If you're about to {}, just take it slow",
			],
			happens: [
				"When {}, we still have far to go",
				"Whenever {}, we help each other grow",
			],
			good: [
				"We sang about {} to the crowd below",
				"I first heard about {} long ago",
				"Let's talk about {}, nice and slow",
				"You taught me about {}, and now I know",
			],
			bad: [
				"We gave up on {} long ago",
				"How do we handle {}? We take it slow",
				"We looked at {} and we said no",
			],
			any: [
				"We sing about {}, nice and slow",
				"You asked about {}, and now you know",
			],
			adverb: [
				"We {} tell our friends the things we know",
				"The water {} starts to flow",
			],
			plain: [
				"The river takes its time, the boats are slow",
				"The lanterns on the balcony still glow",
				"The kites are up, the winds begin to blow",
				"My grandma sang this tune so long ago",
				"The city lights are blinking far below",
				"The seeds we planted now begin to grow",
			],
		},
		// -air
		{
			do: [
				"We'll {} and show the world we care",
				"We stand up to {}, hands in the air",
				"We know how to {}, and we're glad to share",
				"We meet to {} in the city square",
			],
			avoid: [
				"Why would we {}? We wouldn't dare",
				"We don't {}, because we care",
			],
			happens: [
				"When {}, I will be there",
				"As {}, there's music in the air",
			],
			good: [
				"We spoke about {} in the evening air",
				"There were stories about {} everywhere",
				"We know about {}, and we're glad to share",
				"They asked about {} in the city square",
			],
			bad: [
				"We don't want {}, it isn't fair",
				"We've seen {}, and we still care",
				"When we meet {}, we answer with care",
			],
			any: [
				"We sing about {} in the open air",
				"We thought about {}, and we're glad to share",
			],
			adverb: [
				"We {} lift our voices in the air",
				"The audience {} claps from every chair",
			],
			plain: [
				"There's jasmine and there's lemon in the air",
				"A friendly dog is sleeping on the stair",
				"The old guitar is resting on the chair",
				"The swings are moving in the empty square",
				"There's room for one more singer over there",
				"And there is kindness almost everywhere",
			],
		},
	];

	const BRIDGES = [
		[
			"Every road we've ever taken",
			"Every map we've ever drawn",
			"Led us back to this same corner",
			"Led us singing into dawn",
		],
		[
			"If the lights go out this evening",
			"We will light a single flame",
			"If the crowd forgets our faces",
			"We will still recall each name",
		],
		[
			"Turn the pages, turn them slowly",
			"There are wonders in the ink",
			"There is more inside a sentence",
			"Than you ever stop to think",
		],
		[
			"Rain can fall and winds can rattle",
			"Every window, every wall",
			"We have built this house of music",
			"And it will not let us fall",
		],
		[
			"One more verse and one more heartbeat",
			"One more reason to believe",
			"We will carry all this music",
			"With us even when we leave",
		],
		[
			"From the rooftops to the station",
			"From the harbor to the hill",
			"When the final train has left us",
			"We will hear the echo still",
		],
		[
			"Close your eyes and count to seven",
			"Let the silence settle in",
			"Every ending that we've lived through",
			"Was a place we could begin",
		],
		[
			"Paper boats across the water",
			"Little lanterns made of tin",
			"Send your wishes to the ocean",
			"Wait and let the tide come in",
		],
		[
			"We were strangers in September",
			"We were laughing by the spring",
			"It is funny how a melody",
			"Can change most anything",
		],
		[
			"Let the clock run past the hour",
			"Let the coffee cups go cold",
			"There are stories we are writing",
			"There are stories to be told",
		],
	];

	const OUTROS = [
		[
			"Keep the beat and keep it going",
			"Keep the lamp above the door",
			"Sing it once more",
		],
		[
			"Hands together, voices higher",
			"Round the kitchen, round the fire",
			"Sing it softly now",
		],
		[
			"That's the last train leaving",
			"That's the final chord we play",
			"See you all another day",
		],
		[
			"One more time for those who listen",
			"One more time for those who sing",
			"Let the last note ring",
		],
		[
			"Now the street is growing quiet",
			"Now the stars are coming through",
			"This one was for you",
		],
		[
			"Fold the letter, close the cover",
			"Leave the music on for me",
			"Soft as the sea",
		],
		[
			"Drums are fading, lights are fading",
			"But the words are here to stay",
			"We will sing them every day",
		],
	];

	const POS_ALIASES = {
		v: "verb",
		n: "noun",
		adj: "adjective",
		adv: "adverb",
		conj: "conjunction",
	};

	// Adverbs that sit well between a subject and its verb ("we often sing").
	// Others, such as "very" or "well", don't, so they are only named.
	const MID_ADVERBS = new Set([
		"always",
		"never",
		"often",
		"rarely",
		"seldom",
		"sometimes",
		"soon",
		"still",
		"also",
	]);
	const NOT_MID_LY = new Set([
		"daily",
		"early",
		"hourly",
		"monthly",
		"weekly",
		"yearly",
	]);

	function normalizePos(pos) {
		const p = String(pos || "")
			.trim()
			.toLowerCase()
			.replace(/\.$/, "");
		return Object.hasOwn(POS_ALIASES, p) ? POS_ALIASES[p] : p;
	}

	/**
	 * The phrase a word is sung in, and the kind of line that phrase fits.
	 * A word with no written phrase gets one that is correct for every word of its
	 * part of speech; a missing or unknown part of speech is never guessed.
	 * @param {string} word
	 * @param {string} pos
	 * @returns {{kind: string, text: string}}
	 */
	function phraseForWord(word, pos) {
		const clean = String(word || "")
			.trim()
			.toLowerCase();
		const tag = `[${clean.toUpperCase()}]`;
		const p = normalizePos(pos);
		const kinds = Object.hasOwn(PHRASES, p) ? PHRASES[p] : {};
		for (const kind of Object.keys(kinds)) {
			if (Object.hasOwn(kinds[kind], clean)) {
				return { kind, text: kinds[kind][clean].split("*").join(tag) };
			}
		}
		if (p === "verb") return { kind: "any", text: `the verb “to ${tag}”` };
		if (p === "noun") return { kind: "any", text: `the ${tag}` };
		if (p === "adjective") return { kind: "any", text: `something ${tag}` };
		if (p === "adverb") {
			const mid =
				MID_ADVERBS.has(clean) ||
				(clean.endsWith("ly") && !NOT_MID_LY.has(clean));
			return mid
				? { kind: "adverb", text: tag }
				: { kind: "any", text: `the adverb “${tag}”` };
		}
		return { kind: "any", text: `the word “${tag}”` };
	}

	const lastWord = (line) =>
		line
			.toLowerCase()
			.replace(/[^a-z' ]/g, "")
			.split(" ")
			.pop();

	// "night" and "tonight" are the same rhyme word, so they don't share a couplet.
	const sameEnding = (a, b) => a.endsWith(b) || b.endsWith(a);

	/**
	 * Two rhyming lines, one for each phrase; null gives a line without a word.
	 * @param {number} songIndex
	 * @param {number} slot place of the couplet in the song
	 * @param {Array} phrases
	 * @returns {Array<string>}
	 */
	function buildCouplet(songIndex, slot, phrases) {
		// Steps of 3 through 8 rhymes: no rhyme repeats in a song's first 8 couplets.
		const n = RHYMES.length;
		const rhyme = RHYMES[(songIndex + slot * 3) % n];
		const turn = Math.floor(songIndex / n) + slot;
		const lines = [];
		let ending = "";
		phrases.forEach((phrase, i) => {
			const kind = phrase ? phrase.kind : "plain";
			// "the [X]" and "something [X]" also fit the lines for good things. Most
			// of the vocabulary gets these, so two lines per rhyme are too few.
			const pool = kind === "any" ? [...rhyme.any, ...rhyme.good] : rhyme[kind];
			let line = "";
			for (let k = 0; k < pool.length; k++) {
				line = pool[(turn + i + k) % pool.length];
				if (!ending || !sameEnding(lastWord(line), ending)) break;
			}
			ending = lastWord(line);
			lines.push(phrase ? line.split("{}").join(phrase.text) : line);
		});
		return lines;
	}

	/**
	 * Find all words in amiramVocab that are not included in existingSongs.
	 * @param {Array} amiramVocab
	 * @param {Array} existingSongs
	 * @returns {Array} List of missing words
	 */
	function findMissingWords(amiramVocab, existingSongs) {
		if (!Array.isArray(amiramVocab)) return [];
		const existing = new Set();
		if (Array.isArray(existingSongs)) {
			existingSongs.forEach((s) => {
				if (!s || typeof s !== "object") return;
				(Array.isArray(s.highlight_words) ? s.highlight_words : []).forEach(
					(hw) => {
						const w =
							typeof hw === "string"
								? hw.trim().toLowerCase()
								: hw?.word
									? String(hw.word).trim().toLowerCase()
									: "";
						if (w) existing.add(w);
					},
				);
			});
		}

		const seen = new Set();
		return amiramVocab.filter((item) => {
			if (!item || typeof item !== "object") return false;
			const w = String(item.word || "")
				.trim()
				.toLowerCase();
			if (!w || existing.has(w) || seen.has(w)) return false;
			seen.add(w);
			return true;
		});
	}

	/**
	 * Cluster words into groups of 5 to 7 words deterministically.
	 * @param {Array} words
	 * @param {number} groupSize (default 6)
	 * @returns {Array<Array>} Clusters
	 */
	function clusterWords(words, groupSize = 6) {
		if (!Array.isArray(words) || words.length === 0) return [];
		const size =
			Number.isFinite(Number(groupSize)) && Number(groupSize) > 0
				? Math.floor(Number(groupSize))
				: 6;
		const list = words.slice();
		const clusters = [];
		for (let i = 0; i < list.length; i += size) {
			clusters.push(list.slice(i, i + size));
		}
		// If the last cluster has fewer than 4 words and we have previous clusters, merge or balance
		if (clusters.length > 1 && clusters[clusters.length - 1].length < 4) {
			const last = clusters.pop();
			clusters[clusters.length - 1].push(...last);
		}
		return clusters;
	}

	/**
	 * Build a complete lyrical text and Suno style prompt for an array of target words.
	 * @param {number} songIndex
	 * @param {Array} targetWords
	 * @returns {Object} Generated song object
	 */
	function generateSongForWords(songIndex, targetWords) {
		const idx =
			Number.isFinite(Number(songIndex)) && Number(songIndex) >= 0
				? Math.floor(Number(songIndex))
				: 0;
		const theme = THEMES[idx % THEMES.length];
		const rawList = Array.isArray(targetWords) ? targetWords : [];
		const seen = new Set();
		const words = [];
		rawList.forEach((item) => {
			if (typeof item === "string") {
				const clean = item.trim().toLowerCase();
				if (clean && !seen.has(clean)) {
					seen.add(clean);
					words.push({
						word: clean,
						tr: "",
						def: "",
						pos: "unknown",
						level: "B_intermediate",
					});
				}
				return;
			}
			if (!item || typeof item !== "object") return;
			const clean = String(item.word || "")
				.trim()
				.toLowerCase();
			if (!clean || seen.has(clean)) return;
			seen.add(clean);
			words.push({
				word: clean,
				tr: item.hebrew_translation || item.translation || item.tr || "",
				def: item.hebrew_definition || item.def || "",
				pos: item.part_of_speech || item.pos || "unknown",
				level: item.level || "B_intermediate",
			});
		});

		const first = words[0] ? words[0].word : "echo";
		// Quoted, because a verb or an adjective can't follow "of" as it is.
		const title = `Anthem of “${first.charAt(0).toUpperCase() + first.slice(1)}”`;

		const phrases = words.map((item) => phraseForWord(item.word, item.pos));
		const at = (i) => phrases[i] || null;
		// Every chorus line carries a word, so no other song can have the same line.
		// It adds words 3 and 4 and brings back 1 and 2; a short song goes round.
		const hook = (i) =>
			phrases.length ? phrases[i % phrases.length] : null;
		const couplet = (slot, ...pair) => buildCouplet(idx, slot, pair);

		const extra = [];
		for (let i = 6; i < phrases.length; i += 2) {
			extra.push(...couplet(6 + (i - 6) / 2, at(i), at(i + 1)));
		}

		const lyrics = [
			`[Verse 1]`,
			...couplet(0, at(0), null),
			...couplet(1, at(1), null),
			``,
			`[Chorus]`,
			...couplet(2, hook(2), hook(0)),
			...couplet(3, hook(3), hook(1)),
			``,
			`[Verse 2]`,
			...couplet(4, at(4), null),
			...couplet(5, at(5), null),
			``,
			`[Bridge]`,
			...(extra.length ? extra : BRIDGES[idx % BRIDGES.length]),
			``,
			`[Outro]`,
			...OUTROS[idx % OUTROS.length],
		].join("\n");

		const stylePrompt = `${theme.genre}, ${theme.bpm} BPM, ${theme.vibe}, clear crisp English vocals, anthemic melody, memorable hook`;

		return {
			id: idx + 1,
			title,
			genre: theme.genre,
			bpm: theme.bpm,
			target_words: words.map((x) => x.word),
			word_details: words,
			style_prompt: stylePrompt,
			lyrics,
			status: "pending_manual",
			audio_path: `assets/audio/suno_${idx + 1}.mp3`,
			timing_path: `assets/timing/suno_${idx + 1}.lrc`,
		};
	}

	/**
	 * Generate full song suite for all missing Amiram words.
	 * @param {Array} amiramVocab
	 * @param {Array} existingSongs
	 * @returns {Array<Object>} Generated songs
	 */
	function generateFullSuite(amiramVocab, existingSongs) {
		const missing = findMissingWords(amiramVocab, existingSongs);
		const clusters = clusterWords(missing, 6);
		return clusters.map((cluster, i) => generateSongForWords(i, cluster));
	}

	return {
		findMissingWords,
		clusterWords,
		phraseForWord,
		generateSongForWords,
		generateFullSuite,
	};
});
