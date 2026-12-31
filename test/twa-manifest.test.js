'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const twa = JSON.parse(fs.readFileSync(path.join(root, 'twa-manifest.json'), 'utf8'));
const web = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

test('twa-manifest identity: proposed package, real host and start path', () => {
  // PROPOSED, not approved: com.swissystem.shiramiram follows the owner's
  // com.swissystem.* convention, but no ShirAmiram AAB exists yet — the
  // owner approves the name when he creates the app in Play Console.
  assert.equal(twa.packageId, 'com.swissystem.shiramiram');
  assert.equal(twa.host, 'swissystem7.github.io');
  assert.equal(twa.startUrl, '/ShirAmiram/');
  assert.equal(twa.display, 'standalone');
  assert.equal(twa.webManifestUrl, 'https://swissystem7.github.io/ShirAmiram/manifest.json');
});

test('twa-manifest branding is derived from the web manifest, not invented', () => {
  assert.equal(twa.name, web.name);
  assert.equal(twa.launcherName, web.short_name);
  assert.equal(twa.themeColor.toLowerCase(), web.theme_color.toLowerCase());
  assert.equal(twa.backgroundColor.toLowerCase(), web.background_color.toLowerCase());
  assert.equal(twa.orientation, web.orientation);
});

test('twa-manifest icons point at PNG icons that exist in this repo', () => {
  const prefix = 'https://swissystem7.github.io/ShirAmiram/';
  [twa.iconUrl, twa.maskableIconUrl].forEach((url) => {
    assert.ok(url.startsWith(prefix), url);
    assert.ok(url.endsWith('.png'), 'Bubblewrap needs raster icons: ' + url);
    const rel = url.slice(prefix.length);
    assert.equal(fs.existsSync(path.join(root, rel)), true, rel + ' must exist');
  });
});

test('no signing material or build output is in the repo', () => {
  assert.deepEqual(twa.signingKey, { path: './android.keystore', alias: 'android' });
  const bad = [];
  const walk = (dir) => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      if (e.name === 'node_modules' || e.name === '.git') return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(keystore|aab|jks)$/i.test(e.name)) bad.push(path.relative(root, p));
    });
  };
  walk(root);
  assert.deepEqual(bad, [], 'keystores and AABs are created locally by the owner, never committed');
});
