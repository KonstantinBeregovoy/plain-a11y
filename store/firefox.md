# Firefox Add-ons (AMO) listing

The texts for the add-on page on addons.mozilla.org. The texts are the same as for the Chrome Web Store (`store/listing.md`); a test in `tests/package.test.ts` fails if the summary or the full description differ. How to send the package: `docs/FIREFOX.md`.

## Name

Plain A11y

## Summary

Check a page for accessibility problems in plain language: what is wrong, who it affects, how to fix it and who should do it.

## Full description

Plain A11y checks the open page for accessibility problems and explains them in plain language, without WCAG jargon. The extension is made for designers, content editors, PMs and QA people.

What you get:
- A list of problems grouped by severity: critical, serious, minor.
- For every problem: what is wrong, who it affects and how to fix it.
- The role that should handle the task: design, content or code. The list can be filtered by role.
- Highlighting of the problem element right on the page.
- The result stays when you close the window and open it again on the same page, until the page changes. Press “Check page” to check again.
- Check the same page again, also after a reload, and see what changed since the previous check: what was fixed, what is new and what is still there. The copied report shows the same.
- The extension icon shows the number of elements with issues after a check, or a yellow mark when only items for a manual review or AAA recommendations are left (nothing when nothing is found).
- Three separate groups: issues, items that need a manual review, and optional AAA recommendations.
- A Markdown report with checkboxes in one click: paste it into a ticket.

Privacy: the check runs entirely in your browser. The extension collects nothing, sends nothing and loads nothing from the network. It asks only for the activeTab, scripting and storage permissions, with no access to all sites.

Important: automated checking finds only part of the accessibility problems. It does not judge the meaning of texts, how understandable forms are or how the keyboard flow works, so it does not replace checking by a person. If no problems are found, that does not mean the page is accessible. The check itself is performed by the axe-core engine, plus a few checks of our own for what axe does not look at, such as a text cursor that a page makes hard to see, a button or link named only by the title inside its icon, a form field labelled only by the hint text inside it, or a password field that password managers cannot fill. Our own checks only ever ask for a manual review.

The interface and the dictionary are in English only for now.

## Other fields

| Field | Value |
| --- | --- |
| Homepage | https://a11y-ext.bereg.dev/ |
| Support email | contact@bereg.dev |
| Privacy policy | https://a11y-ext.bereg.dev/privacy (the same text as `PRIVACY.md`) |
| License | MIT |
| Category | The owner chooses one that fits, for example Web Development |
| Compatibility | Firefox for desktop only, not Firefox for Android yet |
| Data collection | Comes from the manifest: no data is collected |
| Screenshots | The same five as for Chrome, in the same order: see “Graphics” in `store/listing.md` |

## Release notes (for the current version)

Shown on the add-on page. Replace them with each new version: a short version of the newest entry in `CHANGELOG.md`, the same as on the website page `/changelog`.

Version 0.2.3:

```
- A check for buttons and links whose only name is the title inside their icon. Some screen readers do not read that title, so such a button or link gets an item under "Needs manual review", never an issue.
- Clearer advice for buttons that show only an icon, for images inside buttons and links, and for text that is hard to read against its background.
- Check the same page again, also after a reload, and see what was fixed, what is new and what is still there since the previous check. The copied report shows the same.
- Privacy: the last check of a tab is kept in browser memory until the tab is closed, to compare the next check with it. Nothing is sent anywhere.
- Checks for form fields: a field labelled only by the hint text inside it, a format like DD/MM/YYYY written only inside the field, and password and sign-in fields that password managers cannot fill. They only ever ask for a manual review.
```

## Notes for the reviewer (paste into the form)

```
Plain A11y is built from the attached sources with WXT (Vite) and unmodified axe-core 4.14.1 (MPL-2.0, in package-lock.json).

Build environment: macOS (any OS with Node.js should work). Tested with Node.js 24.21 and npm 11.19; install Node.js from https://nodejs.org (npm comes with it).

Build:
1. npm ci
2. npm run build:firefox
The output is in .output/firefox-mv3 and is identical, file by file, to the uploaded package.

Permissions: activeTab, scripting, storage. No host permissions, no network requests, no remote code, no data is collected or sent anywhere. The last result of a tab is kept in storage.session (browser memory) and the role filter in storage.local.

The warnings about Function() and innerHTML come from the bundled third-party libraries (axe-core and React), not from the extension's own code. The extension's own sources are in src/.
```
