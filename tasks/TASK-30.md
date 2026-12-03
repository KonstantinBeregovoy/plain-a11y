# TASK-30: Buttons named by an icon

Goal: a button whose only name is the title inside its SVG icon gets an item under “Needs manual review”, and the texts for buttons and images inside buttons say how to name an icon button.

Decided by the owner on 3 December 2026, after a check of how Plain A11y handles buttons named by icons (`tests/fixtures/button-names.html`, cases a to i). axe-core's `button-name` gave the expected result in eight of nine cases. The one it misses: `<button><svg><title>Delete</title>…</svg></button>`. Chrome and axe both compute the name “Delete”, which is right by the SVG specification, but screen readers do not all read the title of an SVG that has no `role="img"`. This is a robustness risk, not a sure failure, so it goes to the manual review.

## What can be checked, and what cannot
- **Can:** a button (`button`, `[role="button"]`) that contains an SVG with a `<title>` as a direct child, where the SVG has no `role`, no `aria-label`, no `aria-labelledby` and is not hidden, and the button has no other name: no `aria-label`, no `aria-labelledby` with text, no `title`, no `<label>`, no text, no image with a text description, no named element inside.
- **Cannot:** what a given screen reader really announces. Text hidden only with CSS still counts as a name (as it does for axe). Icon fonts and background images give no name at all, so `button-name` already reports them as issues.
- Links with an SVG title are not checked in this stage.

## Steps
1. `src/content/iconName.ts`: pure helpers (the titled SVGs of a button that need a check, whether the button has another name).
2. `src/content/ownRules.ts`: a check and a rule `plain-button-svg-title`, `reviewOnFail: true`, for `button, [role="button"]` that contain such an SVG.
3. Dictionary: a new entry, role code. The `button-name` text says how to name a button that shows only an icon. The `image-alt` text says that an image inside a button or link describes the action and is never marked as decorative when it is the only content.
4. Fixture `tests/fixtures/button-names.html` (the cases of the check, plus a role="button" element and a button with text next to a titled icon), unit tests and a browser test.
5. `README.md`, `docs/ROADMAP.md`, `CHANGELOG.md`, the store texts (`store/listing.md`, `store/firefox.md`), version 0.2.3 (under review), a draft pull request for the website page `/changelog`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `button-names.html` in Chromium with the built extension: issues `button-name` (`#case-b`, `#case-c`, `#case-f`, `#case-i`, `#case-i2`, `#case-i3`) and `image-alt` (`#case-c > img`); under the manual review exactly `plain-button-svg-title` (`#case-d`, `#case-d2`). Cases a, e, g, h and d3 give nothing.
- The other fixtures give no `plain-button-svg-title` result.
- Breaking the rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Change the page. Add a permission or a dependency.

## Results
1. Done as in the steps. Before the change, on `button-names.html`, axe-core 4.14.1 with our options gave the expected result for cases a, b, c, e, f, g, h, i (and the extra icon font and background image cases); case d passed silently. Chrome's own accessible name matched axe's in every case.
2. The helpers do not use axe internals: they read the button's own name sources, its text, images with a text description and named elements inside, and skip SVGs and anything with `aria-hidden="true"` or `hidden`. Text hidden only with CSS still counts as a name.
3. Tests: 190 Vitest tests pass (183 before; 7 new in `tests/iconName.test.ts`, including an axe run in jsdom on the fixture; the report snapshot changed with the `image-alt` text). 37 browser tests pass (35 before; new: the button page, and no `plain-button-svg-title` result on the other fixtures). `typecheck`, `build`, `zip` (283.98 kB), `zip:firefox` pass; both manifests say 0.2.3 with `activeTab`, `scripting`, `storage`.
4. Mutations (source changed, tests run, file restored): the check always passing fails 1 Vitest test; `reviewOnFail: false` fails 2 Vitest tests.
5. Version 0.2.3 (under review) in `package.json` and `package-lock.json`, the changelog entry, the store description (one more example of an own check, the same in `store/listing.md` and `store/firefox.md`), the Firefox release notes, and a draft pull request for the website page `/changelog`.
6. Not done or not checked: Firefox; a real screen reader pass of the new texts; links with an SVG title (a possible next step).
