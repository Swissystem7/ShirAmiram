const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SCRIPT_PATH = path.join(__dirname, '..', 'src', 'vercel_analytics.js');
const SCRIPT_SOURCE = fs.readFileSync(SCRIPT_PATH, 'utf8');

test('does not append Vercel analytics script on GitHub Pages hosts', () => {
  const appended = [];
  const sandbox = {
    URL,
    location: { protocol: 'https:', hostname: 'swissystem7.github.io' },
    document: {
      querySelector: () => null,
      createElement: (tag) => ({ tagName: tag }),
      head: {
        appendChild: (node) => {
          appended.push(node);
        },
      },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SCRIPT_SOURCE, sandbox, { filename: 'src/vercel_analytics.js' });

  assert.equal(appended.length, 0);
});
