# TASK-28: Own checks for the text cursor (caret)

Goal: the check notices when a page changes the text cursor of a field in a way that can make it hard or impossible to see, and asks a person to look. These are the first checks of our own beyond axe-core.

Decided by the owner on 28 November 2026, after the article by Sara Soueidan on caret styling and accessibility (https://www.sarasoueidan.com/blog/caret-styling-accessibility/, 16 November 2026). The idea: a cursor the page does not touch is the browser's and is fine; a cursor the page changes is a risk and gets a warning.

## What can be checked, and what cannot
- **Can:** a cursor made transparent (`caret-color: transparent`); a cursor with its own color whose contrast against the field background is below 3:1 (non-text contrast); a cursor that the page animates itself (`caret-animation: manual`), where fast blinking can flash.
- **Cannot:** whether the page overrides the cursor settings of the system (thickness, blink rate; a page cannot read them); the cursor of caret browsing (F7) on every background; the real flash rate of an animation; whether the field has another clear focus indicator (it shows only when the field has focus, and we do not move focus on someone else's page). That last point is why every finding is a warning for a person, never an issue.
- `caret-shape` is not checked: the article says it works only in Chromium behind a flag. It is in the monthly recheck list.

## Steps
1. `SPEC.md`: own checks are axe rules added with `axe.configure`, ids start with `plain-`, review-only, each with a dictionary entry and a fixture.
2. `src/content/caret.ts`: pure helpers (read a computed color, contrast ratio, the background behind a field, the three decisions).
3. `src/content/ownRules.ts`: three checks and three rules (`plain-caret-hidden`, `plain-caret-contrast`, `plain-caret-animation`) with `reviewOnFail: true`, for text inputs, text areas and the root of an editable region; the content script adds them once.
4. Three dictionary entries, role design.
5. Fixture `tests/fixtures/caret.html`, unit tests and browser tests.
6. `README.md`, `docs/ROADMAP.md` (done table, CSS properties in the monthly recheck, backlog wording).

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `caret.html` in Chromium with the built extension: no issues; under the manual review exactly `plain-caret-hidden` (`#hidden`), `plain-caret-contrast` (`#pale`, `#dark`) and `plain-caret-animation` (`#note`). A plain field, a red cursor on white, an editable region with the cursor in the text color and a checkbox give nothing.
- `basic.html` and `clean.html` give no `plain-` result.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Move focus or change the page. Read style sheets. Add a permission or a dependency. Change the store texts in this stage.

## Results
1. Done as in the steps. A cursor in the text color is left to axe's `color-contrast` (4.5:1 for the text, which covers the cursor). An unknown background (an image, a gradient, a color format we do not read) gives “cannot tell”, which also goes to the manual review; this only happens for fields with an own cursor color.
2. Chromium 156 of the browser tests reads `caret-animation` and `caret-shape` without a flag, unlike what the article says. In a browser that does not know `caret-animation` the value is empty and the check finds nothing.
3. Tests: 183 Vitest tests pass (170 before; 13 new in `tests/caret.test.ts`; the dictionary tests now add the own rules to axe first). 35 browser tests pass (33 before; new: the caret page, and no `plain-` result on `basic.html` and `clean.html`). `typecheck`, `build`, `zip` (283.28 kB), `zip:firefox` pass.
4. Mutations (source changed, tests run, file restored): the contrast limit 2.9 instead of 3 fails 1 Vitest test; `reviewOnFail: false` for the hidden cursor fails 1 browser test; a text area not counted as a field fails 1 browser test.
5. Firefox Developer Edition 162.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): on `caret.html` no issues, under the manual review `plain-caret-hidden` (`#hidden`) and `plain-caret-contrast` (`#pale`, `#dark`); no `plain-caret-animation`, because Firefox does not know `caret-animation`, as expected. `basic.html`, `clean.html`, `review.html`, `aaa.html` and `mismatch.html` give the same results as in Chromium.
6. Not done or not checked: the real click on the toolbar button in Firefox; a real screen reader pass of the new texts in the popup (they are ordinary review items); the changelog entry is under “Unreleased” (Added).

## Owner's answers (29 November 2026)
- The role of the three entries stays design.
- The full description in `store/listing.md` now says that a few checks of our own run besides axe-core and only ask for a manual review. It is the text for both stores (`docs/FIREFOX.md` reuses it); the owner pastes it into the Chrome Web Store and AMO at the release.
- The website does not change for this stage.
