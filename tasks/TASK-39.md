# TASK-39: Sign-in fields that block pasting

Goal: a password field or a one-time code field where the page cancels pasting gets an item under “Needs manual review”. People who keep passwords in a password manager, or copy a code from a text message or an email, have to type it by hand instead. For people with memory difficulties, dyslexia or slow typing this can stop them from signing in at all. Part of release 0.2.6 (`docs/ROADMAP.md`), approved by the owner.

## What exists now
- axe-core 4.14.1 has no rule about pasting into sign-in fields.
- WCAG 2.2 3.3.8 (Accessible Authentication (Minimum), AA) does not allow a sign-in step that relies on remembering or transcribing, unless the person can get help, for example from a password manager or by copy and paste. A field that cancels pasting takes that help away.

## What can be checked, and what cannot
- **Can (`plain-paste-blocked`, check `plain-paste-allowed`, role code):** an enabled `input type="password"`, or an enabled input whose `autocomplete` has the word `one-time-code`, with an inline `onpaste` attribute that cancels pasting. The attribute is read on the field and on every element around it, up to the page, also across an open shadow root to its host: the paste event goes up through all of them, so `<form onpaste="return false">` blocks every field in the form.
- The attribute text is read, never run. It counts as cancelling when it has `return false` (or `return !1`), a call to `preventDefault()` on any name (`event`, `e`, `evt`), or `returnValue = false`.
- **Cannot:** a paste blocker added by a script with `addEventListener` or with the `onpaste` property (see Known limits); a handler that cancels only sometimes, or calls a function that cancels (`onpaste="return checkPaste(event)"`); a code field without `autocomplete="one-time-code"`.

## Choices
- **A code field** is only a field with `autocomplete="one-time-code"`. Other signs (a name or id like `otp`, `inputmode="numeric"` with `maxlength="6"`) would need guesses and word lists; they are left out to keep the check simple and free of false findings.
- **`oncopy` and `oncut`** are left out: browsers already do not copy from a password field, and copying out of a code field does not stop anyone from signing in.
- **`ondrop`** is left out: dropping text into a field is not how password managers or people usually fill sign-in fields, and the success criterion talks about copy and paste.

## Steps
1. `src/content/paste.ts`: pure helpers. Whether a field is a password or a one-time code field (using `isPasswordField` and `autocompleteWords` from `src/content/autocomplete.ts`), whether a handler text cancels pasting, and whether the field or an element around it has such an `onpaste`.
2. `src/content/ownRules.ts`: one check and one rule, appended at the end, `reviewOnFail: true`, tags `plain-a11y`, `wcag22aa`, `wcag338`, helpUrl the WCAG 2.2 Understanding page for 3.3.8.
3. Dictionary entry `plain-paste-blocked`, role code, appended at the end of the own-rule entries.
4. Fixture `tests/fixtures/paste.html`: a password with `return false`, a one-time code with `event.preventDefault()`, a new password in a form whose `onpaste` sets `event.returnValue = false`, a password field in a shadow root whose host calls `e.preventDefault()`, and the good cases: a sign-in name, a text field and a search field that block pasting (not sign-in fields), a password and a code field with a harmless `onpaste`, a disabled blocked password, a password with no `onpaste`. Unit tests (`tests/paste.test.ts`: helpers and an axe run in jsdom) and browser tests (`tests/e2e/paste.spec.ts`).
5. Firefox Developer Edition by hand, if it can be driven.
6. Not here (the lead integrates them): `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/*`, `store/*`, version number.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `paste.html` in Chromium with the built extension: the blocked password, the blocked code field, the password in the blocking form and the password in the shadow root are under `plain-paste-blocked`, in the review and never in the issues. The good cases give nothing.
- The other fixtures give no `plain-paste-blocked` result.
- The check never runs the attribute text and does not change the page.
- Breaking the rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Run, evaluate or call the handler text, or paste anything into the page. Guess code fields from names or labels. Add a permission or a dependency.

## Known limits
- Only inline `onpaste` attributes are read. A paste blocker added by a script with `addEventListener('paste', ...)`, or by setting the `onpaste` property, cannot be seen: the browser gives no way to list the listeners of an element, and the extension does not run page code.
- The text of the attribute is matched, not understood. A cancel inside a condition (`if (long) return false`) is reported, a cancel inside a called function is not, and the words inside a string or a comment are counted as code.
- Code fields are found only by `autocomplete="one-time-code"`.
- A blocker in a closed shadow root or in a frame axe does not reach is not seen.

## Results (18 December 2026)
1. Done as in the steps. `src/content/paste.ts` has the helpers (`isSignInSecretField`, `cancelsEvent`, `pasteBlocker`); the rule `plain-paste-blocked` (check `plain-paste-allowed`) is appended at the end of `src/content/ownRules.ts`; the dictionary entry is appended after the own-rule entries, role code, so `tests/dictionary.test.ts` needed no change.
2. Deviations: none from the steps. One addition to the first idea: the `onpaste` of elements around the field is read too (a form, the body, the host of a shadow root), because the paste event goes up through them. The first version of the `returnValue` pattern had a guard against `==`; a mutation showed it was never needed, so it was removed.
3. Tests: 287 Vitest tests pass (10 new in `tests/paste.test.ts`: the helpers, an axe run in jsdom on the fixture, and the handler text is not run). 68 browser tests pass (`npm run test:e2e`; 4 new in `tests/e2e/paste.spec.ts`: the fixture really cancels pasting where it says so, the review targets and “Show on page”, the page is not changed and no handler runs, the other fixtures give nothing). `npm run typecheck`, `npm run build`, `npm run build:firefox`, `npm run zip` and `npm run zip:firefox` pass; both manifests have `activeTab`, `scripting`, `storage` and no host permissions.
4. Mutations (source changed, `tests/paste.test.ts` run, file restored): no elements around the field fails 3 tests; no crossing of shadow roots 2; `preventDefault()` not counted 3; code fields left out 2; disabled password counted 2; the check always passes 2; every input matched 1. No crossing of shadow roots also fails the browser test of the review targets.
5. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): on `paste.html` the same four targets as in Chromium, in the review and not in the issues, the page unchanged and no handler run; `forms.html`, `basic.html`, `clean.html`, `shadow.html` and `focus.html` give no `plain-paste-blocked` and the same other items as before.
6. Not done here (the lead integrates them): `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/*`, `store/*`, the version number, the website.

## Questions for the owner
1. A code field is found only by `autocomplete="one-time-code"`. Should fields named like `otp` or `code` with `inputmode="numeric"` count too? That would find more, with some false findings. Now: no.
2. `ondrop` is left out. Should a field that cancels dropping text count as well? Now: no.
