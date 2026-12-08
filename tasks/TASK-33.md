# TASK-33: Password and sign-in fields without autocomplete

Goal: a password field, and the name field of a sign-in form, that do not tell the browser what they are get an item under “Needs manual review”. Without that, password managers cannot fill them or offer to save the password.

Status: done on 8 December 2026, in one pull request with the other form check (`tasks/TASK-32.md`) and the plan `tasks/TASK-34.md`. Decided by the owner on 8 December 2026, after a review of form checks in other tools (ideas only). The owner said yes to the plan the same day.

## What exists now
- axe-core 4.14.1 has `autocomplete-valid`, but it only runs on fields that already have a non-empty `autocomplete` (its `autocomplete-matches` returns false otherwise). A password field with no `autocomplete` gets no result at all; `autocomplete="off"` on a password field passes. Checked on 8 December 2026. So this is not a duplicate.
- WCAG 1.3.5 (Identify Input Purpose) asks for the purpose of fields about the user to be given in code. For people with memory or attention difficulties, and for people who type slowly, a password manager that fills the sign-in form is a real help.

## What can be checked, and what cannot
- **Can, the password (`plain-password-autocomplete`, role code):** an `input type="password"` whose `autocomplete` has none of `current-password`, `new-password`, `one-time-code`. No attribute, `off`, `on` or another value are all reported. The value is read as words, so `section-login current-password` is fine.
- **Can, the sign-in name (`plain-username-autocomplete`, role code):** the text, email or telephone field that comes right before a password field in the same form (other kinds of fields in between, like a checkbox, are skipped), whose `autocomplete` does not have `username`. A field with no form is compared with the other fields with no form on the page.
- **Cannot:** whether `current-password` or `new-password` is the right one (a sign-in form or a sign-up form); a sign-in name field that comes after the password or sits in another form; a sign-in form drawn without an `input type="password"`. The `autocomplete` on the `<form>` itself is not read.

## Steps
1. `src/content/autocomplete.ts`: pure helpers (the words of `autocomplete`, whether a field is the name field before a password).
2. `src/content/ownRules.ts`: two checks and two rules, `reviewOnFail: true`.
3. Two dictionary entries, role code.
4. Fixture `tests/fixtures/forms.html` (shared with `tasks/TASK-32.md`): a sign-in form without `autocomplete`, one with `autocomplete="off"`, a good sign-in form (`username`, `current-password`), a sign-up form (`new-password` twice), a search field, a field with a section word. Unit tests (helpers and an axe run in jsdom) and a browser test.
5. The release texts together with `tasks/TASK-32.md`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `forms.html` in Chromium with the built extension: the password fields without a fitting `autocomplete` are under `plain-password-autocomplete`, the name fields before them under `plain-username-autocomplete`, nothing of these two in the issues. A form with `username` and `current-password`, a sign-up form with `new-password` and a search field give nothing.
- The other fixtures give no `plain-password-` or `plain-username-` result.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Judge identity and contact fields (name, address, phone) by their labels: that needs word lists in many languages and is in the backlog. Add a permission or a dependency.

## Owner's decisions (8 December 2026)
1. The work joins release 0.2.3 (under review): no new version.
2. Only `username` counts on the sign-in name field; `email` does not.

## Results (8 December 2026)
1. Done as in the steps. `src/content/autocomplete.ts` has the helpers; the rules `plain-password-autocomplete` (check `plain-password-purpose`) and `plain-username-autocomplete` (check `plain-username-purpose`) are in `src/content/ownRules.ts`.
2. Checked before the change, with axe-core 4.14.1: `autocomplete-valid` gives no result at all for a password field without the attribute, and passes `autocomplete="off"`. A unit test keeps the first fact.
3. Tests: see `tasks/TASK-32.md`, result 5 (the same fixture and the same runs).
4. Mutations (source changed, unit tests run, file restored): `off` counted as a password purpose fails 2 tests; a name field followed by another text field before the password fails 2.
5. Not done or not checked: Firefox (by hand); sign-in forms on real sites drawn without a `<form>`.
