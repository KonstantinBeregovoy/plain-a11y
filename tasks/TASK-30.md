# TASK-30: Buttons and links named by an icon

Goal: a button or link whose only name is the title inside its SVG icon gets an item under “Needs manual review”, and the texts for buttons and images inside buttons say how to name an icon button.

Decided by the owner on 3 December 2026, after a check of how Plain A11y handles buttons named by icons (`tests/fixtures/button-names.html`, cases a to i). axe-core's `button-name` gave the expected result in eight of nine cases. The one it misses: `<button><svg><title>Delete</title>…</svg></button>`. Chrome and axe both compute the name “Delete”, which is right by the SVG specification, but screen readers do not all read the title of an SVG that has no `role="img"`. This is a robustness risk, not a sure failure, so it goes to the manual review. On 3 December 2026 the owner also asked to cover links the same way, and not to count text hidden with CSS as a name.

## What can be checked, and what cannot
- **Can:** a button (`button`, `[role="button"]`) or link (`a[href]`, `[role="link"]`) that contains an SVG with a `<title>` as a direct child, where the SVG has no `role`, no `aria-label`, no `aria-labelledby` and is not hidden, and the control has no other name: no `aria-label`, no `aria-labelledby` with text, no `title`, no `<label>`, no text, no image with a text description, no named element inside. Hidden means `aria-hidden="true"`, the `hidden` attribute, `display: none` or `visibility: hidden`; text that is only moved off screen (a “visually hidden” class) is read by screen readers and counts as a name.
- **Cannot:** what a given screen reader really announces. A child that the page makes visible again inside a hidden parent is treated as hidden; that rare case can only ask for a review that was not needed. Icon fonts and background images give no name at all, so `button-name` and `link-name` already report them as issues.

## Steps
1. `src/content/iconName.ts`: pure helpers (the titled SVGs of a button that need a check, whether the button has another name).
2. `src/content/ownRules.ts`: a check and a rule `plain-svg-title-name`, `reviewOnFail: true`, for `button, [role="button"], a[href], [role="link"]` that contain such an SVG.
3. Dictionary: a new entry, role code. The `button-name` text says how to name a button that shows only an icon. The `image-alt` text says that an image inside a button or link describes the action and is never marked as decorative when it is the only content.
4. Fixture `tests/fixtures/button-names.html` (the cases of the check, plus a role="button" element, a button with text next to a titled icon, a button whose only text is hidden with CSS, and four links), unit tests and a browser test.
5. `README.md`, `docs/ROADMAP.md`, `CHANGELOG.md`, the store texts (`store/listing.md`, `store/firefox.md`), version 0.2.3 (under review), a draft pull request for the website page `/changelog`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `button-names.html` in Chromium with the built extension: issues `button-name` (`#case-b`, `#case-c`, `#case-f`, `#case-i`, `#case-i2`, `#case-i3`), `image-alt` (`#case-c > img`) and `link-name` (`#case-l3`); under the manual review exactly `plain-svg-title-name` (`#case-d`, `#case-d2`, `#case-d4`, `#case-l1`, `#case-l4`). Cases a, e, g, h, d3 and l2 give nothing.
- The other fixtures give no `plain-svg-title-name` result.
- Breaking the rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Change the page. Add a permission or a dependency.

## Results
1. Done as in the steps. Before the change, on `button-names.html`, axe-core 4.14.1 with our options gave the expected result for cases a, b, c, e, f, g, h, i (and the extra icon font and background image cases); case d passed silently. Chrome's own accessible name matched axe's in every case.
2. The helpers do not use axe internals: they read the control's own name sources, its text, images with a text description and named elements inside, and skip SVGs and anything hidden (attributes or `display`/`visibility`). The rule was first written for buttons only as `plain-button-svg-title`; with links added it is `plain-svg-title-name` (not released under the old id).
3. Tests: 192 Vitest tests pass (183 before; 9 new in `tests/iconName.test.ts`, including an axe run in jsdom on the fixture; the report snapshot changed with the `image-alt` text). 37 browser tests pass (35 before; new: the button and link page, and no `plain-svg-title-name` result on the other fixtures). `typecheck`, `build`, `zip` (284.04 kB), `zip:firefox` pass; both manifests say 0.2.3 with `activeTab`, `scripting`, `storage`.
4. Mutations (source changed, tests run, file restored): the check always passing fails 1 Vitest test; `reviewOnFail: false` fails 2; links left out of the selector fails 4; text hidden with CSS counted as a name fails 3.
5. Version 0.2.3 (under review) in `package.json` and `package-lock.json`, the changelog entry, the store description (one more example of an own check, the same in `store/listing.md` and `store/firefox.md`), the Firefox release notes, and a draft pull request for the website page `/changelog`.
6. Not done or not checked: the automated browser tests run in Chromium only, Firefox is checked by hand (`npm run build:firefox`, temporary add-on in `about:debugging`, `button-names.html` served locally); a real screen reader pass of the new texts.
