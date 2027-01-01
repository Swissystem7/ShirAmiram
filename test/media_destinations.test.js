'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

const urlHelper = html.match(/function safeUrl\(u\) \{[\s\S]*?\n    \}/)[0];

test('כתובת הנגן מוגבלת לפרוטוקול ולמארח מורשים', () => {
  const safeUrl = vm.runInNewContext(urlHelper + '\nsafeUrl', {
    URL, location: { href: 'https://example.org/' },
  });
  for (const input of ['javascript:alert(1)', 'data:text/html,x', 'http://youtube.com/',
    'https://evilyoutube.com/', 'https://spotify.com.evil.example/', 'https://music.apple.com@evil.example/', 'https://[']) {
    assert.equal(safeUrl(input), '', input);
  }
  assert.equal(safeUrl('https://www.youtube-nocookie.com/'), 'https://www.youtube-nocookie.com/');
});

// Exercise the inline handlers, including the URL construction after parsing.
function handler(start, end, context) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.ok(from >= 0 && to > from, start);
  const scope = vm.createContext({ ...context, URL, location: { href: 'https://example.org/' } });
  vm.runInContext(urlHelper, scope);
  vm.runInContext(html.slice(from, to), scope);
}

test('הנגן וקישור הפתיחה משתמשים רק בכתובות של ספק המוזיקה', () => {
  let submit;
  const nodes = {
    'media-link-form': { addEventListener(event, fn) { submit = fn; } },
    'media-link-input': {},
    'media-link-status': { append() {} },
  };
  const created = {};
  handler('(function initMediaLinkForm()', '// --- 30-Song', {
    window: { ShirAmiramMediaLinks: require('../src/media_links.js') },
    navigator: { onLine: true },
    document: { createElement(tag) { return (created[tag] = {}); } },
    $: id => nodes[id] || { replaceChildren() {} },
    setEmbedTab() {},
  });
  for (const [input, embed, open] of [
    ['javascript:alert(1)'],
    ['https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?next=https://evil.example', 'www.youtube.com', 'www.youtube.com'],
    ['https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'open.spotify.com', 'open.spotify.com'],
    ['https://music.apple.com/us/album/1377826053', 'embed.music.apple.com', 'music.apple.com'],
  ]) {
    delete created.iframe;
    delete created.a;
    nodes['media-link-input'].value = input;
    submit({ preventDefault() {} });
    if (!embed) {
      assert.equal(created.iframe, undefined);
      assert.equal(created.a, undefined);
      continue;
    }
    assert.equal(new URL(created.iframe.src).origin, 'https://' + embed);
    assert.equal(new URL(created.a.href).origin, 'https://' + open);
  }
});

test('קובץ מקומי מקבל כתובת זמנית גם כששמו מכיל תגיות', () => {
  let change;
  const audio = {};
  handler("$('audio-file').addEventListener", "$('timing-file').addEventListener", {
    $: id => id === 'audio-file' ? { addEventListener(event, fn) { change = fn; } } : audio,
    URL, A: require('../app.js'),
  });
  const file = new Blob(['<script>'], { type: 'audio/mpeg' });
  file.name = '<script>.mp3';
  change({ target: { files: [file] } });
  try {
    assert.equal(new URL(audio.src).protocol, 'blob:');
    assert.equal(audio.src.includes(file.name), false);
  } finally {
    URL.revokeObjectURL(audio.src);
  }
});
