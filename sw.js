// ShirAmiram — Offline Service Worker (network-first pages, scripts and styles; stale-while-revalidate fonts and images)
const CACHE_NAME = 'shiramiram-cache-v37';

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './privacy.html',
  './css/style.css',
  './css/tailwind.css',
  './css/volt.css',
  './css/shir.css',
  './fonts/fonts.css',
  './fonts/heebo-hebrew.woff2',
  './fonts/heebo-latin.woff2',
  './fonts/heebo-latin-ext.woff2',
  './fonts/heebo-math.woff2',
  './fonts/rubik-digits.woff2',
  './fonts/gveret-levin-hebrew.woff2',
  './fonts/gveret-levin-latin.woff2',
  './app.js',
  './src/vercel_analytics.js',
  './src/ui_shell.js',
  './src/home_screen.js',
  './src/turntable.js',
  './src/media_links.js',
  './src/deck.js',
  './src/xp_engine.js',
  './src/study_streak_badges.js',
  './src/review_calendar_grid.js',
  './src/confidence_score_estimator.js',
  './src/export_summary_formatter.js',
  './src/song_recommender.js',
  './src/study_session_optimizer.js',
  './src/progress_tracker.js',
  './src/progress_ui.js',
  './src/next_action_ui.js',
  './src/alias_clues_data.js',
  './src/alias_engine.js',
  './src/alias_ui.js',
  './src/amiram_vocab_data.js',
  './src/amiram_restatements_data.js',
  './src/amiram_reading_data.js',
  './src/vocab.js',
  './src/suno_generator.js',
  './src/audio_player.js',
  './src/exam_simulator.js',
  './src/amirnet_timed.js',
  './src/exam_bank.js',
  './src/exam_ui.js',
  './src/srs_leitner.js',
  './src/spaced_scheduler.js',
  './src/contextual_clue_analyzer.js',
  './src/vocab_taxonomy.js',
  './src/phonetic_rhyme_matcher.js',
  './src/error_analytics.js',
  './src/quiz_insights_ui.js',
  './src/word_family_builder.js',
  './src/prefix_suffix_engine.js',
  './src/word_insights_ui.js',
  './src/analytics.js',
  './src/speech.js',
  './src/restatement_simulator.js',
  './src/pronunciation_hint.js',
  './src/difficulty_estimator.js',
  './src/song_karaoke.js',
  './src/reading_comprehension.js',
  './src/reading_speed_calculator.js',
  './src/reading_pace_ui.js',
  './src/source_study_ui.js',
  './src/karaoke_scoring.js',
  './src/daily_challenge_scheduler.js',
  './src/melody_synth.js',
  './src/karaoke.js',
  './data/imports/amiram_vocab_full.json',
  './data/imports/amiram_restatements.json',
  './data/imports/amiram_reading_passages.json',
  './data/imports/content_v2.json',
  './data/exam/practice_bank.json',
  './data/suno_prompts/generated_songs.json',
  './shiramiram_vocab_full.json',
  './assets/deck/deck-1-light.webp',
  './assets/deck/needle-1-light.webp',
  './assets/deck/wide-1-light.webp',
  './assets/deck/wide-needle-1-light.webp',
  './assets/deck/deck-1-dark.webp',
  './assets/deck/needle-1-dark.webp',
  './assets/deck/wide-1-dark.webp',
  './assets/deck/wide-needle-1-dark.webp',
  './assets/deck/deck-2-light.webp',
  './assets/deck/needle-2-light.webp',
  './assets/deck/wide-2-light.webp',
  './assets/deck/wide-needle-2-light.webp',
  './assets/deck/deck-2-dark.webp',
  './assets/deck/needle-2-dark.webp',
  './assets/deck/wide-2-dark.webp',
  './assets/deck/wide-needle-2-dark.webp',
  './assets/deck/deck-3-light.webp',
  './assets/deck/needle-3-light.webp',
  './assets/deck/wide-3-light.webp',
  './assets/deck/wide-needle-3-light.webp',
  './assets/deck/deck-3-dark.webp',
  './assets/deck/needle-3-dark.webp',
  './assets/deck/wide-3-dark.webp',
  './assets/deck/wide-needle-3-dark.webp',
  './assets/deck/record-light.webp',
  './assets/deck/record-dark.webp',
  './assets/deck/words-light.webp',
  './assets/deck/words-dark.webp',
  './assets/deck/cover-10.webp',
  './assets/deck/cover-11.webp',
  './assets/deck/cover-20.webp',
  './assets/deck/cover-21.webp',
  './assets/deck/cover-27.webp',
  './assets/deck/cover-28.webp',
  './assets/deck/cover-3.webp',
  './assets/deck/cover-31.webp',
  './assets/deck/cover-36.webp',
  './assets/deck/cover-4.webp',
  './assets/deck/cover-42.webp',
  './assets/deck/cover-45.webp',
  './assets/deck/cover-47.webp',
  './assets/deck/cover-5.webp',
  './assets/deck/cover-6.webp',
  './assets/deck/cover-house.webp',
  './assets/icon-192.svg',
  './assets/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Fetch past the browser HTTP cache (GitHub Pages sends max-age=600): otherwise a new release
      // could precache last release's files, and offline would serve that mixed copy until the next one.
      return cache.addAll(STATIC_ASSETS.map((url) => new Request(url, { cache: 'reload' })));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Tabs whose page came from the cache (offline or a slow network). Their files come from the cache too,
// so a page and its scripts always belong to the same release.
const servedFromCache = new Set();

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const store = (request, response) => {
    if (response && response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  };

  // Pages: network first, revalidating past the browser HTTP cache (GitHub Pages sends
  // max-age=600), so a new release shows on the first visit after it ships. The cached
  // page is used when offline or when the network takes longer than 3 seconds.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        // A link such as ./?tab=quiz or ./index.html#x is still the one page: offline, answer it
        // with the cached page instead of a browser error.
        const fromCache = () =>
          caches.match(event.request, { ignoreSearch: true })
            .then((hit) => hit || caches.match('./index.html'))
            .then((hit) => {
              if (hit) servedFromCache.add(event.resultingClientId);
              return hit;
            });
        const timer = setTimeout(() => {
          fromCache().then((hit) => {
            if (hit && !settled) { settled = true; resolve(hit); }
          });
        }, 3000);
        fetch(event.request, { cache: 'no-cache' }).then((response) => {
          clearTimeout(timer);
          // Keep one copy of the page: a query string must not add another cache entry for each link.
          const url = new URL(event.request.url);
          store(url.search ? url.origin + url.pathname : event.request, response);
          if (!settled) { settled = true; resolve(response); }
        }).catch(() => {
          clearTimeout(timer);
          fromCache().then((hit) => {
            if (!settled) { settled = true; resolve(hit || Response.error()); }
          });
        });
      })
    );
    return;
  }

  // Scripts and styles: network first as well. Answering these from the cache paired a new page with the
  // last release's code for everyone who had visited before.
  const { destination } = event.request;
  if ((destination === 'script' || destination === 'style') && !servedFromCache.has(event.clientId)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => store(event.request, response))
        .catch(() => caches.match(event.request).then((hit) => hit || Response.error()))
    );
    return;
  }

  // Fonts, images and the files of a cached page: answer from cache at once and refresh in the background.
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const refresh = fetch(event.request, { cache: 'no-cache' })
        .then((response) => store(event.request, response))
        .catch(() => cachedResponse || Response.error());
      if (cachedResponse) {
        event.waitUntil(refresh);
        return cachedResponse;
      }
      return refresh;
    })
  );
});
