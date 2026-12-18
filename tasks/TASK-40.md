# TASK-40: An error text not linked to its field

Goal: a review-only own check for WCAG 3.3.1 (Error Identification, level A). A form field is marked as invalid (`aria-invalid="true"`), but no visible error text is linked to it. A screen reader then says “invalid entry” and nothing about what is wrong, and a person who sees the page may not know which text belongs to which field. Part of release 0.2.6 (`docs/ROADMAP.md`).

## What exists now
- axe-core 4.14.1 has no rule that asks for an error text on a field marked invalid.
- axe-core checks the references themselves, in the rule `aria-valid-attr-value`:
  - `aria-describedby` with an id that does not exist goes to the review;
  - `aria-errormessage` (only while `aria-invalid` is true) with an id that does not exist goes to the review; one that points to an element hidden from screen readers is an issue; one that points to a visible element is an issue too, unless that element has `role="alert"`, `aria-live="polite"` or `aria-live="assertive"`, or the same id is also in `aria-describedby`.
- So axe says nothing about a field marked invalid with no link at all, or with a link to an empty element, or with `aria-describedby` to a hidden element. These are what this check adds.

## What can be found, and what cannot
- **Can (`plain-error-not-linked`, role code):** a field (`input` other than hidden and button types, `select`, `textarea`, or an element with a field role: `textbox`, `searchbox`, `combobox`, `listbox`, `spinbutton`, `slider`, `checkbox`, `switch`, `radiogroup`) with `aria-invalid="true"`, where neither `aria-describedby` nor `aria-errormessage` points to an element that exists, is not hidden, and has text.
  - A linked element counts as hidden when it, or any element around it (also the host of its shadow root), has the `hidden` attribute, `aria-hidden="true"`, `display: none` or `visibility: hidden`.
  - Ids are looked up in the same tree as the field: the page, or the shadow root the field is in, as the browser does.
  - Both attributes are read as lists of ids. One linked element that is visible and has text is enough.
- **Which values of `aria-invalid` count:** only `true` (any letter case, spaces around it ignored). `grammar` and `spelling` mark a spelling or grammar mistake in text being written, not a field that was refused, so they are left out. An unknown value (`yes`) is left out too: axe-core already reports it as a wrong value under `aria-valid-attr-value`.
- **Cannot:**
  - an error shown as text near the field, while the field has no `aria-invalid` at all;
  - an error shown only by color (a red border) without `aria-invalid`;
  - an error announced only through a live region, without `aria-invalid` on the field (with `aria-invalid` and no link, it is found);
  - whether the linked text is the error or another hint (“Format: DD/MM/YYYY”): any visible linked text clears the field;
  - whether the linked text says what is wrong in words a person understands;
  - a text hidden off screen by position or by `clip` counts as visible;
  - errors of native validation (`required`, `pattern`, the `:invalid` state) are not seen; the browser shows its own message for them.

## Steps
1. `src/content/errorLink.ts`: pure helpers: whether an element is a field marked invalid (`isInvalidField`), and the text of the visible elements linked with `aria-describedby` or `aria-errormessage` (`linkedErrorText`). `isHidden` from `src/content/placeholder.ts` is exported and reused, so the rule for “hidden” is the same in both checks.
2. `src/content/ownRules.ts`: one check (`plain-error-linked`) and one rule (`plain-error-not-linked`), `reviewOnFail: true`, tags `plain-a11y`, `wcag2a`, `wcag331`, help address `error-identification.html`. Appended at the end of the lists.
3. Dictionary entry `plain-error-not-linked`, role code, written for designers, content people and managers.
4. Fixture `tests/fixtures/errors.html`: bad cases (no link, a hidden linked element, a linked element inside a hidden part of the page, an empty linked element, a missing id, a `select`, a custom text box, an error only in an alert region, `aria-errormessage` to a hidden element, a field in a shadow root) and good cases (a linked visible error, two linked ids, `aria-errormessage` to a visible alert, `aria-invalid="false"`, `aria-invalid="grammar"`, an error shown without `aria-invalid`, a field in a shadow root linked inside it).
5. Unit tests `tests/errorLink.test.ts` (helpers and an axe run in jsdom on the fixture) and browser tests `tests/e2e/errors.spec.ts`.

## Acceptance criteria
- On `errors.html` in Chromium with the built extension: exactly the bad fields are under `plain-error-not-linked` in “Needs manual review”, in page order, the shadow field as `['#host', '#shadow-bad']`; nothing of this rule is in the issues; the good fields give nothing.
- The other fixture pages give no `plain-error-not-linked` result.
- The same in Firefox Developer Edition, if it can be driven.
- Breaking the rule on purpose makes a test fail.
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.

## Do not
Put a finding into the issues. Change the page. Judge the words of the error. Add a permission or a dependency. Edit `CHANGELOG.md`, `README.md`, `PRIVACY.md`, `SPEC.md`, `docs/`, `store/` or `package.json`: the lead does that with the release.

## Known limits
- Any visible linked text clears the field, also a hint that is not the error.
- An error written inside the label (`<label>Email <span>Enter a valid email</span></label>`) is not counted: the label is the name of every field, so counting it would clear every field. Such a field is reported, though a screen reader reads the error with the name (see question 2).
- An error linked to a group (`fieldset` or `role="radiogroup"` with `aria-describedby`) while `aria-invalid` is on each field inside it is reported for each field.
- Whether a screen reader really announces `aria-errormessage` is not judged; support differs.
- A linked element with the `hidden` attribute counts as hidden, also when a style of the page shows it anyway (`p { display: block }` wins over `hidden`). This is the rule of `src/content/placeholder.ts`, shared on purpose.
- Frames and closed shadow roots are not reached, as for the other own checks.

## Results (18 December 2026)
1. Done as in the steps. `src/content/errorLink.ts` has `ERROR_FIELD_SELECTOR`, `isInvalidField` and `linkedErrorText`; the rule `plain-error-not-linked` (check `plain-error-linked`) is at the end of the lists in `src/content/ownRules.ts`; the dictionary entry is at the end of `src/dictionary/dictionary.ts`. The only change to `src/content/placeholder.ts` is `export` on `isHidden`.
2. Checked before the tests, with axe-core 4.14.1 in jsdom and in Chromium on a throwaway page: what axe-core does with the references is as written in “What exists now”. A field marked invalid with no link, with `aria-describedby` to a hidden element, or with a link to an empty element passes every axe-core rule.
3. Overlap with axe-core on `errors.html`: `#errmsg-hidden` is also an issue of `aria-valid-attr-value` (`aria-errormessage` to a hidden element); `#missing-id` and the shadow field `#shadow-bad` (its id is outside its shadow root) are also a review of `aria-valid-attr-value`. Both rules stay: axe-core says the reference is broken, this check says the person gets no error text. The browser test asserts the axe-core items too, so a change in axe-core shows up.
4. One deviation found while building the fixture: the first version of the page had `p { display: block }`, which showed the paragraphs with `hidden`. axe-core then saw the `aria-errormessage` target as visible and reported nothing, while this check counted it as hidden. The fixture now leaves `p` alone; the case is written under “Known limits”.
5. Tests: 283 Vitest tests pass (277 before; 6 new in `tests/errorLink.test.ts`). 67 browser tests pass (64 before; 3 new in `tests/e2e/errors.spec.ts`). `tests/dictionary.test.ts` needed no change: the role is code and the id is in `OWN_RULE_IDS`.
6. Commands: `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass. Both manifests have `activeTab`, `scripting`, `storage` and no host permissions.
7. Mutations (source changed, tests run, file restored): `reviewOnFail: false` fails 1 unit test and 2 browser tests; hidden linked elements counted fails 4; only the element itself checked for hidden (not the elements around it) fails 3; ids looked up in the page instead of the shadow root fails 2; `grammar` and `spelling` counted fails 2; empty linked text counted fails 4; `aria-errormessage` ignored fails 2.
8. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): `errors.html` gives the same ten fields and the same `aria-valid-attr-value` items as Chromium; `basic.html`, `clean.html`, `forms.html`, `shadow.html`, `focus.html`, `button-names.html` and `review.html` give no `plain-error-not-linked` item and the same results as in Chromium.
9. Not done here: `CHANGELOG.md`, `README.md`, `docs/`, the store texts, the rule counts and the website (with release 0.2.6, by the lead); a real screen reader pass of the new texts; a run on real sites.

## Questions for the owner
1. Only `aria-invalid="true"` counts. `grammar`, `spelling` and unknown values are left out (unknown values are already an issue of axe-core). Is that fine?
2. An error written inside the label is reported, because counting the label would clear every field. A screen reader reads such an error with the name, so this is a false alarm for that pattern. Keep it as a review item, or leave such fields out when the label has more text than the visible name? (The second needs a guess at which part of the label is the name.)
3. Any visible linked text clears the field, also a format hint that is not the error. Telling an error from a hint would need word lists, which the earlier checks avoid. Is that fine?
