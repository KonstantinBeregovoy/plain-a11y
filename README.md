# Plain A11y

A Chrome extension that checks the open page for accessibility problems and explains them in plain language. For every problem it shows what is wrong, who it affects, how to fix it and who to hand the task to: a designer, a content editor or a developer.

Who it is for: designers, content editors, PMs and QA people without deep knowledge of WCAG. The reports of axe DevTools, WAVE and Lighthouse are written for developers. Here the report reads without jargon and is split by role right away.

## What it does

- The “Check page” button runs the check on the current tab.
- Problems are grouped by severity (critical, serious, minor) and by role (design, content, code). A role filter is available and is remembered.
- For every problem: what is wrong, who it affects, how to fix it. The technical rule id stays as a small caption, and “Learn more” opens the rule on the website (https://a11y-ext.bereg.dev/rules) in a new tab.
- Cases the automated check could not decide on its own (axe calls them “incomplete”, for example text over a background picture or a video whose captions it cannot judge) are listed in a separate “Needs manual review” section. They are not counted as issues, have the same texts and highlight, and appear in the Markdown report in their own section. The rule that compares the visible text of a link or button with its accessible name (`label-content-name-mismatch`) is always listed here, because a difference is often fine (a link “Notifications” that shows “5”) and a person has to decide.
- Three rules of the optional AAA level (enhanced contrast, links with the same text that go to different addresses, delayed page refresh) and our own check of endless motion that ignores the reduced motion setting are shown in a separate “AAA recommendations” block at the bottom. It is not counted as issues, can be hidden (the choice is remembered), and is included in the Markdown report only while it is shown.
- The “Show on page” button outlines the problem elements and scrolls to the first one. The highlight is removed by pressing the button again or by closing the popup, and the page markup returns to its original state.
- The summary line counts elements and shows three groups: issues, items for a manual review and AAA recommendations (for example “Issues found: 8 (5 kinds)”).
- After a check the icon shows the number of elements with issues on that tab, or a yellow “!” when there are no issues but there are items for a manual review or AAA recommendations. Nothing is shown when nothing is found, because an automated check cannot say that a page is accessible. The number goes away when the tab loads another page.
- The popup keeps the last result of the tab in the memory of the browser (`storage.session`). Closing and opening the window on the same page shows it again; loading another page, closing the tab or closing the browser removes it, and “Check page” checks again.
- A new check of the same page in the same tab, also after a reload, is compared with the previous one: the popup and the copied report say what was fixed, what is new and what is still there. The previous check is kept in the same memory until the tab is closed.
- The “Copy report” button puts a Markdown report with checkboxes on the clipboard, ready to paste into a ticket. “Save as CSV” and “Save as JSON” save the same report as a file, with the WCAG criteria and the help link of each rule; the file is made in the browser and saved like a download, without the `downloads` permission.
- “Copy as ticket” on every finding puts that one finding on the clipboard as a Markdown ticket: the page, the role, the WCAG criteria, what is wrong, who is affected, how to fix it and up to 10 elements.
- “Check by hand” under the result lists 10 things an automated check cannot judge (keyboard, focus order, keyboard traps, focus hidden under other parts, alt texts, headings and link texts, error messages, zoom and reflow, captions, contrast themes), each with how to check it, the role and the WCAG criteria. It is hidden until opened. The ticks are kept in `storage.session` for the tab and the page, until the tab is closed.

## Install

The easy way: add Plain A11y from the [Chrome Web Store](https://chromewebstore.google.com/detail/plain-a11y/cnldihaficjignkhpgodanceilllbjfb). It is free and needs no account.

## Build from source

You need Node.js and npm (tested on Node.js 22 and 24).

```bash
npm install
npm run build
```

Then in Chrome:

1. Open `chrome://extensions` and turn on “Developer mode”.
2. Click “Load unpacked” and choose the `.output/chrome-mv3` folder.
3. Open a page, click the extension icon and press “Check page”.

To check local files (`file://`), turn on “Allow access to file URLs” in the extension settings.

For Firefox (version 140 or newer, and Firefox for Android 142 or newer) run `npm run build:firefox` and load `.output/firefox-mv3` as a temporary add-on. How to try it on a computer and on an Android phone, how to send it to addons.mozilla.org and what was checked: [docs/FIREFOX.md](docs/FIREFOX.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the extension into `.output/chrome-mv3` |
| `npm run zip` | Builds the archive for upload to the Chrome Web Store: `.output/plain-a11y-<version>-chrome.zip` |
| `npm run build:firefox` | Builds the extension for Firefox into `.output/firefox-mv3` |
| `npm run zip:firefox` | Builds the archives for addons.mozilla.org: the package `.output/plain-a11y-<version>-firefox.zip` and the sources `.output/plain-a11y-<version>-sources.zip` |
| `npm run typecheck` | Type check (TypeScript strict) |
| `npm run test` | Tests (Vitest) |
| `npm run test:e2e` | Builds, then runs 131 browser tests: the built extension is loaded into a real Chromium (check, “Show on page”, badge, kept result, comparison, own checks, export and ticket, the manual checklist, no network, the popup page with axe, the Claude Code plugin) |
| `npm run icons` | Regenerates the 16, 48 and 128 px icons and the 512 px icon of the Claude Code plugin from `scripts/icon.svg` |
| `npm run build:skill` | Builds the check file of the Claude Code plugin: `plugin/plain-a11y/skills/check-accessibility/scripts/plain-a11y-check.js` |
| `npm run dev` | Development build with reload |

### Browser tests

`npm run test:e2e` needs a Chromium for Playwright: run `npx playwright install chromium` once, or set `PLAYWRIGHT_CHROMIUM_PATH` to a browser that is already installed. The tests load a temporary copy of `.output/chrome-mv3` that has the extra host permission a driven browser needs, so the real manifest is never changed; a test checks that the copy differs only by that line. They use only the local pages in `tests/fixtures`.

## Claude Code plugin

`plugin/plain-a11y` is a Claude Code plugin with one skill, `check-accessibility`. Claude runs the same checks as the extension (axe-core with the same options, our own checks and the dictionary) on a page of a project under development in headless Chromium, fixes what is found in the code and checks again. The check file is built from `src/skill/entry.ts` with `npm run build:skill`; a test fails when the committed file is older than the sources, and browser tests compare its results with the extension on every test page. Install it with `claude plugin marketplace add KonstantinBeregovoy/plain-a11y` and `claude plugin install plain-a11y@plain-a11y`. See `plugin/plain-a11y/README.md` and `tasks/TASK-46.md`.

## Architecture

```
popup (React)  ──run-check──▶  service worker  ──executeScript──▶  content script (axe-core)
      ▲                              │                                      │
      └────── list of problems ──────┴────────── axe result ◀───────────────┘
```

1. The popup sends a command to the service worker.
2. The service worker injects the content script into the active tab with `chrome.scripting.executeScript` and sends it a message.
3. The content script runs axe-core on the page and returns a compact list of violations.
4. The popup turns axe rules into plain words through the dictionary, groups the result and displays it.
5. The highlight takes the same route: popup → service worker → content script. While the popup is open it keeps a port to the service worker, and closing the popup removes the highlight.

Repository layout:

| Folder | What is inside |
| --- | --- |
| `src/popup` | React interface and settings storage |
| `src/background` | Service worker |
| `src/content` | axe-core runner and element highlight |
| `src/dictionary` | Rule dictionary: title, who is affected, how to fix, role |
| `src/report` | Grouping, the Markdown, CSV and JSON reports, the ticket text, message types |
| `tests` | Unit tests, an axe test of the popup itself, a page fixture |
| `docs` | Accessibility checklist of the extension itself |
| `store` | Chrome Web Store materials |
| `tasks` | Task files, one per stage: goal, steps, acceptance criteria, what not to do, and the results |
| `SPEC.md`, `AGENTS.md` | The specification and the rules for the coding agent. `CLAUDE.md` points to `AGENTS.md` |

### Why axe-core

Writing and maintaining your own accessibility rules is expensive and risky: it is easy to be wrong and to produce false positives. axe-core is a widely accepted open-source engine that has been maintained for years and runs entirely in the browser. The extension only makes its result understandable to a non-technical person. The axe-core version is pinned to an exact number in `package.json`, because the set of rules changes between versions and the dictionary relies on it. Update it deliberately and run the dictionary tests.

A few things axe does not look at are added as our own checks (from stage 28, `tasks/TASK-28.md`, `tasks/TASK-30.md`, `tasks/TASK-32.md`, `tasks/TASK-33.md`, `tasks/TASK-34.md`, `tasks/TASK-35.md`, `tasks/TASK-38.md` to `tasks/TASK-42.md`, `tasks/TASK-49.md`, `tasks/TASK-50.md`). They are written as axe rules (`src/content/ownRules.ts`), so they run in the same check and show on the page the same way, and they go to “Needs manual review”: a text field whose cursor is made transparent, a cursor with its own color below 3:1 against the field, a cursor whose color the page animates itself, a button or link whose only name is the title inside its SVG icon, a form field whose only name is its placeholder, a format or rule given only in the placeholder, a password field without `autocomplete` of `current-password`, `new-password` or `one-time-code`, the sign-in name field before it without `autocomplete="username"`, a focusable element whose focus outline the page's style sheets take away without drawing another sign (read from the style sheets, focus is never moved; style sheets from other addresses cannot be read, and the review says so once), a password or one-time code field where an `onpaste` attribute cancels pasting, an email or telephone field without `autocomplete`, a field inside a label that belongs to another control and so has no name, a field marked invalid with no visible error text linked to it, a form field whose background, border, outline and sharp shadow all stand out less than 3:1 from the page around it, and a focus sign or a field edge drawn only with shadows and colors, which disappears in forced colors (contrast themes in Windows, own colors in Firefox). One own check is an AAA check and goes to the “AAA recommendations” block instead: an element that keeps moving with a CSS animation while the page's style sheets have no rule for `prefers-reduced-motion`. One own check cannot be an axe rule, because one run of axe sees only one moment: lost focus (`src/content/focusWatch.ts`), when the element with keyboard focus is removed or hidden and focus falls back to the page. The content script watches for it from the first check until the page is reloaded, and each check adds what it saw to “Needs manual review”.

### Why Manifest V3

It is the format the Chrome Web Store requires for new extensions. It also enforces the right constraints: all code lives inside the package, there is no remotely loaded code, and permissions are minimal. The extension asks only for `activeTab`, `scripting` and `storage`, with no access to all sites: the check starts by clicking the icon and touches only the current tab.

## Limitations

- **Automated checking finds only part of the problems.** axe-core cannot judge meaning: whether an image is described well, whether a form is understandable, whether the tab order is logical. An empty report does not mean the page is accessible. This extension does not replace manual checking (keyboard, screen reader).
- The content of nested iframes is not included in the check.
- “Show on page” works for elements in the page and in open shadow DOM, including nested shadow roots. Elements in closed shadow roots cannot be reached, and issues inside iframes are not found at all, because the content of iframes is not checked. If an issue ever points into a frame, its button is disabled and the reason is written next to it. An element with no visible area (for example an empty icon link) is shown through its nearest visible parent, and the popup says so. An element that is not drawn at all (in the page head, or hidden with no visible parent) cannot be outlined, and the popup says that too. An element clipped by a parent with hidden overflow can still be outlined only partly.
- Chrome service pages (`chrome://…`) and the Chrome Web Store cannot be checked: the browser does not let extensions in.
- The interface, the dictionary and the report are in English only.
- The dictionary describes every rule axe runs by default (90), plus the minimum clickable size rule (`target-size`), three AAA rules we switch on and twenty own checks (three of the text cursor, one of buttons and links named by an icon, two of placeholders, two of sign-in fields, two of the focus indicator, one of lost focus, one of pasting, one of error messages, two of motion, one of the edge of form fields, two of forced colors, one of email and telephone fields, one of fields that share a label), 114 in total. A rule that is not in the dictionary, for example after an axe-core update, is shown with the English axe description and the role “code”. Experimental and deprecated rules, which axe keeps off by default, are not run.

## Website

The website of the project is a separate static site in its own repository (plain HTML and CSS, deployed to Cloudflare Workers). Its images are made from `store/screenshots` with `npm run site-assets -- <path to the site repository>/assets`. Its page with every rule (https://a11y-ext.bereg.dev/rules) is made from the dictionary: `npm run site-rules -- <path to the site repository>/data/rules.json` writes the data, and `npm run rules` in the site repository makes the page. The site repeats `PRIVACY.md` and `LICENSE` as web pages, so change them together.

## Privacy

The extension collects nothing and sends nothing. Details are in [PRIVACY.md](PRIVACY.md).

## Accessibility of the extension itself

The interface is checked with axe in the tests and in a real browser. What has been checked, and what is left for manual checking with a screen reader, is recorded in [docs/a11y-checklist.md](docs/a11y-checklist.md).

## License

Plain A11y is released under the [MIT License](LICENSE), copyright (c) 2026 Konstantin Beregovoy. The extension bundles axe-core (MPL-2.0) and React (MIT); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) before you open a pull request, and [SECURITY.md](SECURITY.md) to report a security problem. Found a page where the check or “Show on page” goes wrong? Open an issue with the form: it asks for the page, the problem and what happened.
