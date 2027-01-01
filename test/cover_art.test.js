const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const C = require(path.join(root, 'src/cover_art.js'));

test('cover art: generated from the song id — deterministic, varied, no network', () => {
  assert.strictEqual(C.backgroundFor(7), C.backgroundFor(7), 'the same song always gets the same cover');
  const hues = new Set();
  for (let id = 1; id <= 30; id++) hues.add(C.hueFor(id));
  assert.ok(hues.size >= 24, 'the 30 songs spread across the colour wheel, got ' + hues.size);
  const bg = C.backgroundFor(3);
  assert.ok(bg.includes('linear-gradient'), 'a gradient base');
  assert.ok(bg.includes('radial-gradient'), 'the geometric sun disc');
  assert.ok(bg.includes('repeating-linear-gradient'), 'the stripe band from the app cover language');
  assert.ok(!/https?:|url\(|ytimg/.test(bg), 'the generated cover references nothing external');
});

test('cover art: no game page hotlinks YouTube thumbnails any more', () => {
  for (const page of ['game-alias.html', 'game-fill-line.html', 'game-race.html', 'game-duel.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.ok(!html.includes('ytimg'), page + ' must not reference YouTube image servers');
    assert.ok(!html.includes('hqdefault'), page + ' must not build thumbnail URLs');
    assert.ok(!html.includes('g-cover-img'), page + ' has no cover <img> left');
    assert.ok(html.includes('src/cover_art.js'), page + ' loads the generated-cover module');
    assert.ok(html.includes('backgroundFor'), page + ' paints its cover from code');
  }
  const duel = fs.readFileSync(path.join(root, 'game-duel.html'), 'utf8');
  assert.ok(duel.includes('peek-art'), 'the setup preview swatch is generated too');
});
