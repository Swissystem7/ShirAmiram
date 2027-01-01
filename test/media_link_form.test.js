'use strict';
// The link form of index.html, run on a small stand-in page: a pasted link must show its own player.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const start = HTML.indexOf('    function safeUrl(');
const BLOCK = HTML.slice(start, HTML.indexOf('\n    })();', start) + '\n    })();'.length);

function element() {
  const names = new Set();
  return {
    names, attrs: {}, on: {}, children: [], value: '', text: '',
    classList: { toggle: (c, on) => { if (on) names.add(c); else names.delete(c); } },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(type, fn) { this.on[type] = fn; },
    replaceChildren(...c) { this.children = c; },
    append(...c) { this.children.push(...c.filter(x => typeof x !== 'string')); this.text += c.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); },
    set textContent(v) { this.text = String(v); },
    get textContent() { return this.text; }
  };
}

function paste(link) {
  const ids = {};
  const $ = (id) => (ids[id] = ids[id] || element());
  const window = { ShirAmiramMediaLinks: require(path.join(ROOT, 'src/media_links.js')) };
  new Function('window', 'document', 'navigator', '$', 'location', BLOCK)(
    window, { createElement: element }, { onLine: true }, $, { href: 'https://example.org/' }
  );
  $('media-link-input').value = link;
  $('media-link-form').on.submit({ preventDefault() {} });
  return $;
}

const LINKS = {
  spotify: 'https://open.spotify.com/track/7pKfPomDEeI4TPT6EOYjn9',
  youtube: 'https://youtu.be/dQw4w9WgXcQ',
  apple: 'https://music.apple.com/us/album/imagine/1440853775?i=1440853787'
};

for (const [provider, link] of Object.entries(LINKS)) {
  test('a pasted ' + provider + ' link shows its player and says so', () => {
    const $ = paste(link);
    for (const n of Object.keys(LINKS)) {
      assert.equal($(n + '-box').names.has('hidden'), n !== provider, n + ' box');
      assert.equal($('embed-tab-' + n).attrs['aria-pressed'], String(n === provider), n + ' button');
    }
    assert.equal($(provider + '-box').children.length, 1);
    assert.equal(new URL($(provider + '-box').children[0].src).protocol, 'https:');
    assert.equal(new URL($('media-link-status').children[0].href).protocol, 'https:');
    assert.match($('media-link-status').textContent, /^מנגן למטה/);
  });
}
