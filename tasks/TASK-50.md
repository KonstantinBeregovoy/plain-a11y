# TASK-50: Email and phone fields without autocomplete, fields that share a label (release 0.2.9)

Goal: two things axe says nothing about get an item under “Needs manual review”: an email or telephone field that does not tell the browser what it asks for, and a field inside a `<label>` that belongs to another control, so that the field has no name.

Approved by the owner on 31 December 2026: one release, one pull request per repository, every finding in “Needs manual review”.

## What exists now
Checked on 31 December 2026 with axe-core 4.14.1.
- `autocomplete-valid` only runs on fields that already have a non-empty `autocomplete`, so an email or telephone field without it gets no result.
- `<label>Range <input> <input></label>`: in Chrome the second field has no accessible name, and axe reports nothing, because it accepts the label around a field as its name. The same with `<select>` and `<input>` in one label.

## What can be checked, and what cannot
- **`plain-contact-autocomplete`, role code:** an `input` of type `email` or `tel`, enabled and not read-only, whose `autocomplete` is missing, empty, `on` or `off`. The type says what is asked in any language, so no word lists are needed. The sign-in name before a password is left to `plain-username-autocomplete`. A word that does not exist is left to `autocomplete-valid`.
  - **Cannot:** whether the field asks for the person's own details (a field for a friend's email needs nothing); a `tel` field used only to get a number keyboard (a card number, a code); name and address fields, which have no type of their own.
- **`plain-shared-label`, role code:** an input, select or text area inside a `<label>` that holds two or more controls, where the label belongs to another one and the field has no name from another label, `aria-label`, `aria-labelledby` or `title`. A field named only by its placeholder stays in `plain-placeholder-label`.
  - **Cannot:** a label with a single field whose `for` points elsewhere; fields in shadow DOM that a label outside cannot reach.

## Steps
1. `src/content/autocomplete.ts`: the two helpers for contact fields. `src/content/sharedLabel.ts`: the helpers for a shared label.
2. `src/content/ownRules.ts`: two checks and two rules, `reviewOnFail: true`. `src/dictionary/dictionary.ts`: their texts.
3. Fixture `tests/fixtures/contact-labels.html`, unit tests, a browser test.
4. Release 0.2.9: version, changelog, store texts, documents, the check file of the plugin, the website.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On the fixture page in Chromium with the built extension both rules find exactly the planted cases, under the review and not in the issues.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Judge fields by their labels or names. Change what the older rules find. Add a permission or a dependency.

## Results (31 December 2026)
1. Done as in the steps. The extension explains 114 rules, 20 of them its own checks. The older fixtures `caret.html`, `errors.html`, `field-border.html` and `forced-colors.html` had email or telephone fields without `autocomplete`; they got the attribute, so that each page still shows only its own cases. On `forms.html` the field `#ph-email` is now also under `plain-contact-autocomplete`.
2. Tests: 423 Vitest tests and 131 browser tests pass. The browser test also asks Chromium for the accessible names: the second fields of a shared label have none.
3. Mutations (source changed, unit tests run, file restored): six changes, each fails at least one test. The first run missed one, a single control in a label that belongs elsewhere; the test got a case for it.
4. Claude Code plugin: the check file is built again, version 0.1.3.
5. Firefox of Playwright, with the check file of the plugin: the same results, with the same elements, as in Chromium on all 21 fixture pages.
6. Real pages (31 December 2026, a throwaway script, the check file of the plugin in headless Chromium): gov.uk, developer.mozilla.org, github.com, getbootstrap.com (form controls), tailwindcss.com, bbc.com/news, wordpress.org, ikea.com/us/en, stripe.com, en.wikipedia.org, apple.com, booking.com, mui.com (text field). One finding in all: an email field without `autocomplete` on the Bootstrap page. Most of these are start pages with few form fields, so this says little about how often the cases happen.

## Not checked
- The built extension in Firefox Developer Edition, as in the earlier releases.
- The popup opened by a click on the icon.
- What a screen reader says about a field in a shared label: the accessible name was read from Chromium.
