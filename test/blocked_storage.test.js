const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function makeSecurityError() {
  const err = new Error('The operation is insecure.');
  err.name = 'SecurityError';
  return err;
}

function withBlockedLocalStorage(fn) {
  const hadGlobal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw makeSecurityError();
    },
  });
  try {
    return fn();
  } finally {
    if (hadGlobal) Object.defineProperty(globalThis, 'localStorage', hadGlobal);
    else delete globalThis.localStorage;
  }
}

function makeMemoryStorage() {
  const data = new Map();
  return {
    getItem(k) { return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { data.set(k, String(v)); },
  };
}

test('affected modules do not throw when globalThis.localStorage getter throws SecurityError', () => {
  const SRS = require(path.join(ROOT, 'src', 'srs_leitner.js'));
  const Analytics = require(path.join(ROOT, 'src', 'analytics.js'));
  const Speech = require(path.join(ROOT, 'src', 'speech.js'));
  const SongKaraoke = require(path.join(ROOT, 'src', 'song_karaoke.js'));
  const Alias = require(path.join(ROOT, 'src', 'alias_engine.js'));
  const Progress = require(path.join(ROOT, 'src', 'progress_tracker.js'));
  const Karaoke = require(path.join(ROOT, 'src', 'karaoke.js'));
  const QuizInsights = require(path.join(ROOT, 'src', 'quiz_insights_ui.js'));

  withBlockedLocalStorage(() => {
    assert.deepEqual(SRS.loadState(), { version: 1, cards: {}, dailyStats: {} });
    assert.equal(SRS.saveState({ version: 1, cards: {}, dailyStats: {} }), false);

    assert.deepEqual(Analytics.loadAnalyticsState(), { version: 1, cards: {}, attempts: [] });
    assert.equal(Analytics.saveAnalyticsState({ version: 1, cards: {}, attempts: [] }), false);

    assert.deepEqual(Speech.getSettings(), { rate: 0.9, pitch: 1.0, lang: 'en-US', voiceName: '' });
    assert.equal(Speech.saveSettings({ rate: 1.1 }), false);

    assert.equal(SongKaraoke.trackEvent('word_clicked', { word: 'ubiquitous' }), false);

    assert.deepEqual(Alias.load(), Alias.emptyState());
    assert.equal(Alias.save(Alias.emptyState()), false);

    assert.equal(Progress.load(), null);
    assert.equal(Progress.save(Progress.emptyState()), false);

    const summary = Karaoke.finishSession({ songId: 'song-1', score: 120, hits: 3, totalTargets: 4 });
    assert.equal(summary.score, 120);
    assert.equal(summary.isNewHighScore, true);

    assert.doesNotThrow(() => {
      QuizInsights.onAnswer({ question: 'However, it worked.' }, 'wrong', 'right', false, null);
    });
  });
});

test('all affected modules load and run in a browser-like sandbox with blocked localStorage', () => {
  const sandbox = { console, Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Error, isFinite };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  Object.defineProperty(sandbox, 'localStorage', {
    configurable: true,
    get() {
      throw makeSecurityError();
    },
  });
  vm.createContext(sandbox);

  const files = [
    'src/srs_leitner.js',
    'src/analytics.js',
    'src/speech.js',
    'src/song_karaoke.js',
    'src/alias_engine.js',
    'src/progress_tracker.js',
    'src/karaoke.js',
    'src/quiz_insights_ui.js',
  ];

  for (const file of files) {
    assert.doesNotThrow(() => {
      vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
    }, `${file} should load cleanly when localStorage throws`);
  }

  assert.doesNotThrow(() => {
    sandbox.ShirAmiramSRS.loadState();
    sandbox.ShirAmiramSRS.saveState({ version: 1, cards: {}, dailyStats: {} });
    sandbox.ShirAmiramAnalytics.loadAnalyticsState();
    sandbox.ShirAmiramAnalytics.saveAnalyticsState({ version: 1, cards: {}, attempts: [] });
    sandbox.ShirAmiramSpeech.getSettings();
    sandbox.ShirAmiramSpeech.saveSettings({ rate: 1.0 });
    sandbox.ShirAmiramSongKaraoke.trackEvent('play', { songId: 's1' });
    sandbox.ShirAmiramAlias.load();
    sandbox.ShirAmiramAlias.save(sandbox.ShirAmiramAlias.emptyState());
    sandbox.ShirAmiramProgress.load();
    sandbox.ShirAmiramProgress.save(sandbox.ShirAmiramProgress.emptyState());
    sandbox.ShirAmiramKaraoke.finishSession({ songId: 's1', score: 50, hits: 1, totalTargets: 2 });
    sandbox.ShirAmiramQuizInsights.onAnswer({ question: 'test' }, 'alpha', 'beta', false, null);
  });
});

test('normal storage behavior is preserved when localStorage is available', () => {
  const SRS = require(path.join(ROOT, 'src', 'srs_leitner.js'));
  const Analytics = require(path.join(ROOT, 'src', 'analytics.js'));
  const Speech = require(path.join(ROOT, 'src', 'speech.js'));
  const SongKaraoke = require(path.join(ROOT, 'src', 'song_karaoke.js'));

  const mem = makeMemoryStorage();

  const srsState = { version: 1, cards: { w1: { box: 2 } }, dailyStats: {} };
  assert.equal(SRS.saveState(srsState, mem), true);
  assert.deepEqual(SRS.loadState(mem), srsState);

  const analyticsState = { version: 1, cards: { w1: { box: 1 } }, attempts: [{ word: 'w1', correct: true }] };
  assert.equal(Analytics.saveAnalyticsState(analyticsState, mem), true);
  assert.deepEqual(Analytics.loadAnalyticsState(mem), analyticsState);

  assert.equal(Speech.saveSettings({ rate: 1.25, pitch: 0.9 }, mem), true);
  assert.equal(Speech.getSettings(mem).rate, 1.25);

  assert.equal(SongKaraoke.trackEvent('inspect', { word: 'coherent' }, mem), true);
  const events = JSON.parse(mem.getItem(SongKaraoke.TRACKING_KEY));
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'inspect');
  assert.equal(events[0].word, 'coherent');
});
