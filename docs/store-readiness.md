# Store readiness — ShirAmiram (refreshed on main 0563940, 2027-01-02)

Refresh of the 2027-01-02 audit (then on 6d27dab) after the store
documents landed. Code state only; owner-side items are listed at the
bottom and are not fixable in this repo. The stale size budget in row 5
is unchanged — per the owner's standing decision on size budgets it is
documented, not adjusted.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Version + versionCode in a TWA manifest | OK | `twa-manifest.json` is tracked at the repo root: `appVersion: "1.0.0"`, `appVersionCode: 1`, `packageId: com.swissystem.shiramiram`, host `swissystem7.github.io`. Valid for a first upload; every later update must bump the code. |
| 2 | Play store assets | OK | `store/play/feature-graphic.png` is exactly 1024x500; all four screenshots (`screenshot-1-home`, `screenshot-2-vocab`, `screenshot-3-practice`, `screenshot-4-alias-game`) are exactly 1080x1920 — the Play phone dimensions. |
| 3 | `manifest.webmanifest` valid, icons in all sizes | OK | The manifest file itself was renamed to `manifest.webmanifest` (PR #285, merged) and the live copy at swissystem7.github.io/ShirAmiram/manifest.webmanifest is identical to the repo file. PNG icons declared and present with dimensions matching the declarations exactly: 192x192 (any), 512x512 (any), 512x512 (maskable), plus two SVG entries. The TWA icon URLs point at the same assets. |
| 4 | Service worker does not miss files | OK | `sw.js` (cache `shiramiram-cache-v63` — bumped once since the last audit, by the manifest rename) precaches every asset it lists; every one exists on disk, including the four game pages and their modules. |
| 5 | Tests and checks on clean main | OK, except one stale size budget | `npm test` 969 tests, 0 failures; the coverage gate passes 2/2 (all 2,654 dictionary words covered). `check:html`, `check:css`, `check:assets`, `check:reachability` pass. **`check:size` still has one exceeded budget, unchanged**: "the word list" (`src/amiram_vocab_data.js` + `src/alias_clues_data.js`) is 313.58 kB brotli against a 300 kB limit (+13.58 kB) — re-measured today; the dictionary sits at full 2,654-word coverage and the budget predates it. The other six budgets pass. Not adjusted here, per the owner's size-budget decision. |
| 6 | `assetlinks.json` on the TWA host | PRESENT | `https://swissystem7.github.io/.well-known/assetlinks.json` carries a record for `com.swissystem.shiramiram` with the shared upload-key SHA-256 (`95:A9:71:14:…:E3:CB`) — one of twelve app records in the live file (the last audit said "the other five"; the file has since grown). Note: if Play App Signing re-signs the app with a different key, this record must be updated with that key's SHA-256 from Play Console → App integrity. Nothing was invented or changed here. |
| 7 | Store documents | COMPLETE | `docs/store-listing.md` (PR #286, merged) and `docs/play-submission.md` (PR #287, merged) are both on main; the privacy page is live at https://swissystem7.github.io/ShirAmiram/privacy.html (200). The submission sheet records the contact email aviran2606@gmail.com — no document item is missing. |
| 8 | AAB build | NOT BUILT YET | No AAB exists for ShirAmiram. The TWA project configuration is in the repo (row 1); building the bundle is an owner-session step with the shared upload key, following `docs/play-release.md`. |

## Decisions left to the owner

1. The word-list size budget (row 5): raise it now that coverage is
   complete, or set a size task.
2. Build the AAB and submit: the Play Console submission itself, the
   12 closed-test testers, and the upload — owner-side, per
   `docs/play-submission.md`.
3. Bump `appVersionCode` on every update after the first upload.
