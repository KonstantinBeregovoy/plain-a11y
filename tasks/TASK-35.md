# TASK-35: Caret checks: every color format, animation only when the cursor really moves

Goal: the three text cursor checks of `tasks/TASK-28.md` see every color format a browser can return, and the animation check speaks only when the page really animates the cursor. Released as 0.2.4.

Decided by the owner on 13 December 2026, after a review of the caret checks against the code and against Chromium 156 (ideas only).

## What was wrong
1. `plain-caret-hidden` read only `rgb()` and `rgba()`. A browser returns other forms for modern colors: in Chromium 156 `color-mix(in srgb, red, transparent 100%)` computes to `color(srgb 0 0 0 / 0)` and `oklch(0.5 0.1 30 / 0)` stays `oklch(0.5 0.1 30 / 0)`. Such a cursor is invisible, but it was not found as hidden; it went to the contrast check as “cannot tell”. A pale `oklch()` cursor could not be measured at all.
2. `plain-caret-animation` reported every field with `caret-animation: manual`. Without an animation that only means a cursor that does not blink, which is fine for the person. And a page that animates `caret-color` without `manual` was not found.
3. `plain-caret-animation` pointed to WCAG 2.3.1 (Three Flashes). That criterion counts only flashes of a large enough area; a cursor one or two pixels wide is far below it. So the link claimed more than the check can say.

## Steps
1. `src/content/caret.ts`: `rgb()` and `rgba()` are read as text, as before. Any other color is read by drawing it on a 1×1 canvas (the browser converts it to sRGB), and its alpha is read from the text after `/`, so that a hidden cursor never depends on canvas rounding. A hidden cursor needs only the alpha, so it needs no canvas at all.
2. The background behind a field and the contrast use the same reading, so an `oklch()` cursor or background is measured instead of “cannot tell”.
3. `plain-caret-animation`: fails only when a running animation of the field changes `caret-color` (`getAnimations()` and `getKeyframes()`, which also work for style sheets from other addresses). `caret-animation` is not read any more.
4. `plain-caret-animation`: tags `best-practice` instead of `wcag2a`, `wcag231`; the link points to Understanding 2.2.2 (Pause, Stop, Hide), the nearest reading about blinking content. The dictionary entry speaks about the system setting for cursor blinking and about reduced motion, not about flashes.
5. Fixture `tests/fixtures/caret.html`: hidden cursors in `oklch()` and `color-mix()`, a pale `oklch()` cursor, a field with `caret-animation: manual` and no animation, an animation that does not touch the cursor, and a cursor color animation without `manual`. Unit tests and browser tests.
6. Version 0.2.4: `package.json`, `package-lock.json`, `CHANGELOG.md` (“under review”), `README.md`, `docs/ROADMAP.md`, `docs/FIREFOX.md`, `docs/PROJECT_LOG.md`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `caret.html` in Chromium with the built extension: no issues; under the manual review `plain-caret-hidden` for the transparent, `oklch()` and `color-mix()` cursors, `plain-caret-contrast` for the pale hex and pale `oklch()` cursors and the dark field, `plain-caret-animation` for the two fields whose cursor color is animated. The field with `manual` and no animation, the animation of another property, a plain field, a red cursor, the editable region and the checkbox give nothing.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Move focus or change the page. Read style sheets. Count the blink rate. Check `caret-shape` (it stays in the monthly recheck). Add a permission or a dependency.

## Known limits
- An animation set only for `:focus` runs only while the field has focus, and we do not move focus, so it is not seen.
- A cursor animated by a script (a timer that changes the style) is not seen.
- Firefox does not know `caret-animation`; the animation check does not need it any more, so it works there too.

## Results
1. Done as in the steps. `caret.ts` has `parseAlpha`, `readColor` and `animatesCaretColor`; `isCaretAnimationManual` is gone. The canvas reader is in `ownRules.ts` (`canvasColor`): it checks the value with `CSS.supports('color', …)` and draws on a 1×1 canvas that never enters the page.
2. Tests: 238 Vitest tests pass (231 before; new in `tests/caret.test.ts`: `parseAlpha`, `readColor`, a modern background, hidden cursors in color functions, a modern cursor measured, the animation decision). 46 browser tests pass; the caret test expects the new targets. `typecheck`, `build`, `zip` (287.10 kB) and `zip:firefox` (287.18 kB) pass; both manifests say 0.2.4 with `activeTab`, `scripting`, `storage` and no host permissions.
3. Mutations (source changed, the caret browser test run, file restored): contrast without the canvas reader fails it (`#oklch-blue` becomes “cannot tell”); a hidden cursor read from `rgb()` only fails it and 1 Vitest test; the old decision by `caret-animation: manual` fails it.
4. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): on `caret.html` the same three review items with the same targets as in Chromium, `#blink` included; `basic.html`, `clean.html` and `forms.html` as in Chromium. Firefox 163 needs `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1` for a script to talk to the popup page.
5. Not done here: the upload to the stores (the owner) and the date in the changelog; the website entry (its own pull request).
6. Released on 13 December 2026: version 0.2.4 is on addons.mozilla.org and in the Chrome Web Store the same day.
