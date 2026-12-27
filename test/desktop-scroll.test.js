const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// main is the scroll container. When it was only 480px wide on a computer, the
// wheel did nothing outside the column and the scrollbar sat mid-window.
test('on wide screens main spans the window and keeps the column with padding', () => {
	const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'shir.css'), 'utf8');
	const wide = css.slice(css.indexOf('@media (min-width: 900px)'));
	const rule = wide.slice(wide.indexOf(':root[data-theme] main {'), wide.indexOf('}', wide.indexOf(':root[data-theme] main {')));
	assert.match(rule, /max-width: none;/);
	assert.match(rule, /padding-inline: max\(16px, calc\(50% - 224px\)\);/);
});
