# TASK-32: A placeholder used as the label, and a format hint in the placeholder

Goal: a form field whose only label is its placeholder, and a placeholder that carries a format or a rule nobody else repeats, get an item under “Needs manual review”.

Status: done on 8 December 2026, in one pull request with the other form check (`tasks/TASK-33.md`) and the plan `tasks/TASK-34.md`. Decided by the owner on 8 December 2026, after a review of form checks in other tools (ideas only). The owner said yes to the plan the same day.

## What exists now
- axe-core 4.14.1 accepts a non-empty `placeholder` as the name of a field: the rule `label` passes with the check `non-empty-placeholder`, and `label-title-only` passes too (it looks only at `title` and `aria-describedby`). Checked on 8 December 2026 with a field that has only `placeholder="Email"`: both rules pass, nothing is reported.
- So the screen reader gets a name, but the person who sees the page loses it: the placeholder disappears as soon as they start typing, it is often pale, and when they come back to a filled form they cannot tell which field is which.
- A placeholder like “DD/MM/YYYY” or “At least 8 characters” has the same problem in a field that has a label: the rule is gone while the person types, which is exactly when they need it.

## What can be checked, and what cannot
- **Can, the label (`plain-placeholder-label`, role design):** a text field (`input` of type text, email, url, tel, password, number, or with no type; `textarea`) with a non-empty placeholder and no other name: no `<label>` with text, no `aria-label`, no `aria-labelledby` with text, no `title`. Search fields are left out (`type="search"`, `role="searchbox"`, a field inside `<search>` or `role="search"`): a single search box with a button next to it is a common and accepted pattern.
- **Can, the hint (`plain-placeholder-hint`, role content):** a text field that has its own name and a placeholder that looks like a format or a rule, while no hint is linked to the field with `aria-describedby` and the label itself does not give the format. A field named only by its placeholder goes to the label check only, so one field gives one item.
- **How a format hint is recognised, without word lists.** The placeholder is read by its shape, not by its words, so it works in any language:
  1. it contains a digit: “At least 8 characters”, “12/05/1990”, “+44 7700 900123”, “6 digits”;
  2. or it contains a mask: the same letter two or more times next to `/`, `.`, `-` or `:`, in any alphabet: “DD/MM/YYYY”, “TT.MM.JJJJ”, “ΗΗ/ΜΜ/ΕΕΕΕ”, “hh:mm”, “MM/YY”;
  3. or it contains a run of filler characters: `___`, `###`, `XXXX`.
- **Cannot:** a rule written only in words (“at least eight characters”, “letters only”) is missed; a placeholder with a number that is not a rule (“Address line 2”) asks for a review that was not needed. Both are accepted because the item is only a review. Whether a label hidden off screen or an `aria-label` is visible to a sighted person cannot be told reliably, so such fields are not reported (see question 2).

## Steps
1. `src/content/placeholder.ts`: pure helpers (the other name of a field, whether a placeholder looks like a hint, whether a hint is linked or given in the label).
2. `src/content/ownRules.ts`: two checks and two rules, `reviewOnFail: true`, for text fields with a non-empty placeholder.
3. Two dictionary entries: `plain-placeholder-label` (design), `plain-placeholder-hint` (content).
4. Fixture `tests/fixtures/forms.html` (shared with `tasks/TASK-33.md`): fields with only a placeholder, a visible `<label>` plus a placeholder, a date mask, a password rule, a hint linked with `aria-describedby`, a format in the label, a search field. Unit tests (helpers and an axe run in jsdom on the fixture) and a browser test.
5. `README.md`, `docs/ROADMAP.md`, `CHANGELOG.md`, the store texts, `docs/PROJECT_LOG.md` and `docs/articles/FACTS.md` (rule counts), the website `/changelog`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `forms.html` in Chromium with the built extension: the fields named only by their placeholder are under `plain-placeholder-label`, the fields with a label and a format only in the placeholder are under `plain-placeholder-hint`, and nothing of these two is in the issues. A field with a visible label and a plain placeholder, a hint linked with `aria-describedby`, a format given in the label and a search field give nothing.
- The other fixtures give no `plain-placeholder-` result.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Change the page. Use word lists. Add a permission or a dependency.

## Owner's decisions (8 December 2026)
1. The work joins release 0.2.3 (under review): no new version.
2. The hint is recognised by its shape as described: a digit, a mask, or a run of filler characters.
3. A field with an `aria-label` or a label hidden off screen, plus a placeholder, is not reported in this stage.

## Results (8 December 2026)
1. Done as in the steps. `src/content/placeholder.ts` has the helpers; the rules `plain-placeholder-label` (check `plain-own-label`) and `plain-placeholder-hint` (check `plain-hint-outside-placeholder`) are in `src/content/ownRules.ts`.
2. Checked before the change, with axe-core 4.14.1 in jsdom: a field with only `placeholder="Email"` passes `label` and `label-title-only`.
3. A mask may have brackets or punctuation around it (“Expiry date (MM/YY)”); “e.g.”, “and/or” and “A/B” are not masks, because a mask needs a part with the same letter at least twice.
4. A linked hint counts only when it has text and is not hidden (`hidden`, `aria-hidden="true"`, `display: none`, `visibility: hidden`).
5. Tests: 231 Vitest tests pass (213 before; 10 new in `tests/placeholder.test.ts`, 8 new in `tests/autocomplete.test.ts`). 46 browser tests pass (44 before; new: the forms page, and no placeholder or autocomplete item on the other fixtures). On `forms.html` axe-core reports no issues.
6. Mutations (source changed, unit tests run, file restored): search fields not left out fails 2 tests; the hint check also on fields named only by the placeholder fails 1; a hidden linked hint counted fails 1; `reviewOnFail: false` on the label rule fails 2.
7. Not done or not checked: Firefox (by hand, as for `tasks/TASK-30.md`); a real screen reader pass of the new texts; a run on real sites to see how often a number in a placeholder is not a rule.
