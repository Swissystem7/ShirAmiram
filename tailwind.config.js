// Tailwind 3.4.17 build of css/tailwind.css (npm run build:css). The theme is the one index.html used
// to hand to the Play CDN (tailwind.config = {...}); content lists every file whose class names reach
// the page, the page itself and the scripts that write markup. The committed file is what the site
// and CI serve, so the deploy does not need a Tailwind step in GitHub Actions.
/** @type {import('tailwindcss').Config} */
const c = (name) => `var(--color-${name})`;
module.exports = {
  content: ['./index.html', './app.js', './src/**/*.js', './sw.js'],
  theme: {
    extend: {
      // The utilities that are left in the markup take their colours from the tokens in css/volt.css.
      colors: {
        neon: { purple: c('primary'), pink: c('primary') },
        stage: { 950: c('surface-2'), 900: c('surface-2'), 800: c('surface') },
        indigo: { 200: c('primary-text'), 300: c('primary-text'), 400: c('primary-text'), 500: c('primary'), 600: c('primary'), 700: c('primary-border'), 900: c('primary-subtle'), 950: c('primary-subtle') },
        slate: { 100: c('text'), 300: c('text-muted'), 400: c('text-muted'), 700: c('border'), 800: c('border') },
        gray: { 200: c('text'), 300: c('text-muted'), 400: c('text-muted') },
        amber: { 300: c('accent-subtle-text'), 400: c('accent-subtle-text'), 800: c('accent-border'), 950: c('accent-subtle') },
        emerald: { 300: c('success-text'), 400: c('success-text'), 500: c('primary') },
        pink: { 400: c('accent-text'), 500: c('primary') },
        purple: { 400: c('primary-text') }
      }
    }
  },
  plugins: []
};
