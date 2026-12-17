# TASK-36: Hidden caret check: a blinking caret is not a hidden caret

Goal: `plain-caret-hidden` gives the same result whatever moment the check meets. A field whose caret color the page animates belongs only to `plain-caret-animation` (`tasks/TASK-35.md`). Part of 0.2.5.

Found on 16 December 2026 while checking TASK-34 in Firefox Developer Edition 163; the owner decided to fix it now.

## What was wrong
In Firefox on `tests/fixtures/caret.html`, `plain-caret-hidden` reported `#hidden`, `#oklch-hidden`, `#mix-hidden`, `#note` and `#blink`; Chromium reported only the first three. `#note` and `#blink` animate the caret with `@keyframes blink { 50% { caret-color: transparent; } }` and `step-end`.

## Cause
It is not a difference between the browsers. The computed `caret-color` is the current frame of a running animation, in both. Read every 170 ms after the page loads, `#note` and `#blink` give `rgb(0, 0, 0)` from 0 to 500 ms of each second and `rgba(0, 0, 0, 0)` from 500 to 1000 ms, in Chromium 156 and in Firefox 163 alike. `plain-caret-hidden` read only that value, so its answer depended on the moment of the check.

The Playwright test checks the page within the first half second, so Chromium always looked right. The Firefox run over WebDriver BiDi is slower and met the transparent half. The Firefox result in `tasks/TASK-35.md` (step 4 of its results) matched Chromium by chance. A person who starts the check a few seconds after opening a page met the wrong answer in about half of the checks, in Chrome too.

## Fix
1. `src/content/caret.ts`: `isCaretAlwaysHidden(caretColor, animations)` is true only when the computed caret color is transparent and no running animation of the field changes `caret-color` (the same decision as `animatesCaretColor`). A caret that is transparent in every keyframe, or a transparent caret with an animation of another property, is still hidden.
2. `src/content/ownRules.ts`: the check `plain-caret-visible` uses it with the keyframes that `plain-caret-still` already reads (`getAnimations()` and `getKeyframes()`). The check still never changes the page and reads no style sheet. No other check changes.
3. Tests: in `tests/caret.test.ts`, the transparent frame of a blink animation is not a hidden caret, with the keyframes as Chromium gives them (`rgb()`) and as Firefox gives them (`auto`, `transparent`); a caret that stays transparent still is. In `tests/e2e/check.spec.ts`, a new browser test stops the animations of `caret.html` at 250 ms and at 750 ms (only the test does this) and expects the same hidden and animation items both times.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e` pass.
- On `caret.html` in Chromium and in Firefox, at any frame of the animation: `plain-caret-hidden` for `#hidden`, `#oklch-hidden`, `#mix-hidden`; `plain-caret-animation` for `#note`, `#blink`; `plain-caret-contrast` as before.
- Breaking the fix on purpose makes a test fail.

## Do not
Change other checks. Pause, restart or otherwise change the page's animations from the extension. Add a permission or a dependency.

## Results
1. Done as in the fix. 240 Vitest tests pass (238 before; 2 new). 47 browser tests pass (46 before; 1 new). `typecheck` and `build` pass.
2. Mutation: with the old decision (the animations not taken into account) the new browser test fails at 750 ms (`#note` and `#blink` appear under `plain-caret-hidden`); the TASK-35 browser test still passes, which is why the problem was not seen. Restored.
3. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository, `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`): on `caret.html` live, stopped at 250 ms and stopped at 750 ms, the same three review items with the same targets as in Chromium; `basic.html` and `clean.html` as in Chromium. The code of `main` in the same run: at 250 ms three targets under `plain-caret-hidden`, at 750 ms five (`#note` and `#blink` added).

## Open questions for the owner
1. The website: does this fix need an entry on the website (a pull request in the website repository)? Not done here; the store texts do not change.
2. `plain-caret-contrast` depends on the moment in the same way: it reads the current frame of a caret color animation, so a page that animates a pale caret could pass or fail depending on when the check runs. On `caret.html` this gives no difference (the animated caret is either the text color or transparent), and this task does not change other checks. Should it get its own task?
