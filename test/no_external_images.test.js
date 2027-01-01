const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

/* Permanent guard for the 2027-01-01 legal fix: no shipped page or
   script may ever request artwork from a third-party image CDN again
   (the games hotlinked real album covers from YouTube's image
   servers). Covers are generated in code (src/cover_art.js); song and
   artist names stay as text.
   Scope: image CDNs only — ytimg (YouTube thumbnails), mzstatic
   (Apple artwork), scdn (Spotify images, i.scdn.co). Player embeds
   and links (open.spotify.com/embed, music.apple.com) are not image
   requests and are not banned here. Test files are excluded: they
   name the banned hosts in assertions like this one. */
const BANNED = [/ytimg/i, /mzstatic/i, /scdn/i];

function shippedFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'test') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...shippedFiles(p));
    else if (/\.(html|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

test('no external image CDNs anywhere in shipped html/js — covers are generated, never hotlinked', () => {
  const files = shippedFiles(root);
  assert.ok(files.length > 20, 'the scan actually covers the app, got ' + files.length + ' files');
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const re of BANNED) {
      assert.ok(!re.test(text), path.relative(root, f) + ' references a banned image CDN (' + re.source + ') — generate the cover in code instead');
    }
  }
});
