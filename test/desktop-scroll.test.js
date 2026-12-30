const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// When main was a 480px scroll container on a computer, the wheel did nothing outside the
// column and the scrollbar sat mid-window. Now the page itself scrolls, and main spans it.
test('on wide screens main spans the window and keeps the column with padding', () => {
	const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'shir.css'), 'utf8');
	const wide = css.slice(css.indexOf('@media (min-width: 900px)'));
	const rule = wide.slice(wide.indexOf(':root[data-theme] main {'), wide.indexOf('}', wide.indexOf(':root[data-theme] main {')));
	assert.match(rule, /max-width: none;/);
	const base = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
	assert.match(base.match(/\nmain \{([^}]*)\}/)[1], /overflow: visible;/);
	assert.doesNotMatch(base.match(/\nbody \{([^}]*)\}/)[1], /overflow: hidden|height: 100d?vh;\s*max-height/);
	assert.match(rule, /padding-inline: max\(clamp\(20px, 4\.4vw, 56px\), calc\(50% - 544px\)\);/);
});
