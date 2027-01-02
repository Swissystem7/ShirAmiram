# Store readiness — ShirAmiram (checked on main 6d27dab, 2027-01-02)

One audit pass in the same shape as the other apps, plus the Play store
assets the owner added in PR #283. Nothing repairable was broken: no code
is changed by this PR. One stale size budget is recorded in row 5 — per
the owner's standing decision on size budgets it is documented, not
adjusted.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Version + versionCode in a TWA manifest | OK | `twa-manifest.json` is tracked at the repo root: `appVersion: "1.0.0"`, `appVersionCode: 1`, `packageId: com.swissystem.shiramiram`, host `swissystem7.github.io`. Valid for a first upload; every later update must bump the code. |
| 2 | Play store assets | OK | `store/play/feature-graphic.png` is exactly 1024x500; all four screenshots (`screenshot-1-home`, `screenshot-2-vocab`, `screenshot-3-practice`, `screenshot-4-alias-game`) are exactly 1080x1920 — the Play phone dimensions. |
| 3 | `manifest.webmanifest` valid, icons in all sizes | OK | PNG icons declared and present with dimensions matching the declarations exactly: 192x192 (any), 512x512 (any), 512x512 (maskable), plus two SVG entries. The live copy at swissystem7.github.io/ShirAmiram/manifest.webmanifest is identical to the repo file, and the TWA icon URLs point at the same assets. |
| 4 | Service worker does not miss files | OK | `sw.js` (cache `shiramiram-cache-v62`) precaches 104 assets; every one exists on disk, including the four game pages and their modules (the offline set from PR #248). |
| 5 | Tests and checks on clean main | OK, except one stale size budget | `npm test` 969 tests, 0 failures. `check:html`, `check:assets`, `check:reachability`, `check:deadcode` pass. `check:css` passes once dependencies are installed (`npm ci`) — the committed `css/tailwind.css` is up to date; an earlier failure reading was a clone without `node_modules`, not a repo defect. **`check:size` has one exceeded budget on unmodified main**: "the word list" (`src/amiram_vocab_data.js` + `src/alias_clues_data.js`) is 313.58 kB brotli against a 300 kB limit (+13.58 kB) — the dictionary grew to full 2,654-word coverage after the budget was set; the other six budgets pass. `doctor` is green except this step. Not adjusted here, per the owner's size-budget decision. |
| 6 | `assetlinks.json` on the TWA host | PRESENT | `https://swissystem7.github.io/.well-known/assetlinks.json` carries a record for `com.swissystem.shiramiram` with the shared upload-key SHA-256 (`95:A9:71:14:…:E3:CB`), the same fingerprint as the other five apps listed there. Note: if Play App Signing re-signs the app with a different key, this record must be updated with that key's SHA-256 from Play Console → App integrity. Nothing was invented or changed here. |

## Decisions left to the owner

1. The word-list size budget (row 5): raise it now that coverage is
   complete, or set a size task.
2. Bump `appVersionCode` on every update after the first upload.
