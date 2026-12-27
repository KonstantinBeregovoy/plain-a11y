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
- A Markdown report with checkboxes in one click: paste it into a ticket. Or save the result as a CSV or JSON file, or copy one finding as a ticket of its own.
- A short list of what to check by hand, such as the keyboard, zoom and captions, with how to do it and who should. Tick items off as you go.
- A “Learn more” link on every problem. It opens the rule on our website in a new tab, only when you press it.

Privacy: the check runs entirely in your browser. The extension collects nothing, sends nothing and loads nothing from the network. It asks only for the activeTab, scripting and storage permissions, with no access to all sites.

Important: automated checking finds only part of the accessibility problems. It does not judge the meaning of texts, how understandable forms are or how the keyboard flow works, so it does not replace checking by a person. If no problems are found, that does not mean the page is accessible. The check itself is performed by the axe-core engine, plus a few checks of our own for what axe does not look at, such as a text cursor that a page makes hard to see, keyboard focus that a page hides, keyboard focus that gets lost when the element you were on disappears (watched from the first check until the page is reloaded), a button or link named only by the title inside its icon, a form field labelled only by the hint text inside it, a password field that password managers cannot fill or that does not allow pasting, an error message that is not connected to its field, a form field that is hard to tell apart from the page, keyboard focus or a field edge that disappears in a contrast theme, or endless motion that ignores the reduced motion setting. Our own checks only ever ask for a manual review, or give an AAA recommendation.

The interface and the dictionary are in English only for now.

## Other fields

| Field | Value |
| --- | --- |
| Homepage | https://a11y-ext.bereg.dev/ |
| Support email | contact@bereg.dev |
| Privacy policy | https://a11y-ext.bereg.dev/privacy (the same text as `PRIVACY.md`) |
| License | MIT |
| Category | The owner chooses one that fits, for example Web Development |
| Compatibility | Firefox for desktop (140 or newer) and Firefox for Android (142 or newer). It comes from the manifest (`gecko_android`), so AMO sets it by itself |
| Data collection | Comes from the manifest: no data is collected |
| Screenshots | The same five as for Chrome, in the same order: see “Graphics” in `store/listing.md` |

## Release notes (for the current version)

Shown on the add-on page. Replace them with each new version: a short version of the newest entry in `CHANGELOG.md`, the same as on the website page `/changelog`.

Version 0.2.8:

```
- New check: keyboard focus that disappears in a contrast theme of Windows or with your own colors in Firefox, because it is drawn only with a shadow or a color.
- New check: form fields that lose their edge there.
- Both go to the manual review, with a simple way to fix them.
- “Check by hand” has a tenth item: how to look at your page in forced colors.
```

## Notes for the reviewer (paste into the form)

```
Plain A11y is built from the attached sources with WXT (Vite) and unmodified axe-core 4.14.1 (MPL-2.0, in package-lock.json).

Build environment: macOS (any OS with Node.js should work). Tested with Node.js 24.21 and npm 11.19; install Node.js from https://nodejs.org (npm comes with it).

Build:
1. npm ci
2. npm run build:firefox
The output is in .output/firefox-mv3 and is identical, file by file, to the uploaded package.

Permissions: activeTab, scripting, storage. No host permissions, no network requests, no remote code, no data is collected or sent anywhere. The last result of a tab and the ticks of the manual checklist are kept in storage.session (browser memory) and the role filter in storage.local. CSV and JSON files are made in the page with a Blob and a download link; the downloads permission is not used.

“Learn more” in the popup is an ordinary link (target="_blank", rel="noopener noreferrer") to the project website, https://a11y-ext.bereg.dev/rules, with the id of the rule after #. It opens only when the user presses it; the extension itself requests nothing.

The warnings about Function() and innerHTML come from the bundled third-party libraries (axe-core and React), not from the extension's own code. The extension's own sources are in src/.
```
