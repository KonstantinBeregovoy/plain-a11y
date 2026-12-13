# Roadmap

This file lists what is planned, in order, and what is parked. Stage files with acceptance criteria are in `tasks/`.

## Done: stages 7 to 16

All of these are finished. The results and deviations are at the end of each task file in `tasks/`.

| Stage | What |
| --- | --- |
| 7 | Fixes and refactor from the architecture review |
| 8 | Popup typography |
| 9 | `target-size` (WCAG 2.2 AA) turned on |
| 10 to 13 | Plain-language dictionary for all rules axe runs by default |
| 14 | “Needs manual review” section |
| 15 | “AAA recommendations” block, hideable |
| 16 | “Show on page” for elements inside open shadow DOM |

## Done: stage 17

| Stage | What |
| --- | --- |
| 17 | “Show on page” for elements with no visible area (nearest visible parent, or a clear message). Still open: elements clipped by a parent with hidden overflow, and the real cases from the owner's manual run (page, issue, what happens), to be collected after publishing. |

## Done: stages 28, 30, 31, 32, 33 and 35

| Stage | What |
| --- | --- |
| 32 | Two review-only checks for placeholders: a field whose only name is its placeholder, and a format or rule given only in the placeholder (recognised by its shape, not by words). See `tasks/TASK-32.md`. |
| 33 | Two review-only checks for sign-in forms: a password field without `autocomplete` of `current-password`, `new-password` or `one-time-code`, and the name field before it without `username`. See `tasks/TASK-33.md`. |
| 28 | The first own checks: three review-only rules for the text cursor (made transparent, its own color below 3:1, animated by the page). See `tasks/TASK-28.md`. |
| 35 | The text cursor checks read every color format (a transparent `oklch()` or `color-mix()` cursor is found, a modern color is measured), and the animation check speaks only when the page animates the cursor color. Released as 0.2.4. See `tasks/TASK-35.md`. |
| 30 | A review-only check for buttons and links named only by the title inside their SVG icon, and clearer advice for icon buttons in the dictionary. See `tasks/TASK-30.md`. |
| 31 | Compare two checks: a new check of the same page in the same tab, also after a reload, says what was fixed, what is new and what is still there, in the popup and in the report. See `tasks/TASK-31.md`. |

## Done: stages 26 and 27

| Stage | What |
| --- | --- |
| 26 | Plain A11y for desktop Firefox 140 or newer, built from the same code. See `tasks/TASK-26.md` and `docs/FIREFOX.md`. |
| 27 | One version number for two stores (0.2.1) and the release routine for the Chrome Web Store and addons.mozilla.org. See `tasks/TASK-27.md`. |

## Done: stages 22 to 25

| Stage | What |
| --- | --- |
| 22 | Release 0.2.0 prepared: version, manifest description from the listing, privacy line, changelog. See `tasks/TASK-22.md`. |
| 23 | The popup keeps the last result of a tab in `storage.session` and shows it again; it is dropped when the tab loads another page or is closed. See `tasks/TASK-23.md`. |
| 24 | The icon and the summary count elements in three groups, a yellow “!” when only a manual review or AAA recommendations are left, and `label-content-name-mismatch` moved to the manual review. See `tasks/TASK-24.md`. |
| 25 | A changelog in one format with dates (`CHANGELOG.md`) and a page `/changelog` on the website. See `tasks/TASK-25.md`. |

## Done: stage 20

| Stage | What |
| --- | --- |
| 20 | Browser end-to-end tests in the repository (`@playwright/test`, `npm run test:e2e`, 33 tests after stage 24). See `tasks/TASK-20.md`. |
| 21 | Removed the badge reset listener of stage 19: Chrome resets the badge itself on a full navigation, and an e2e test guards that. Stage 23 brought a listener back for single-page sites, where Chrome keeps the badge. See `tasks/TASK-21.md`. |

## Done: stage 19

| Stage | What |
| --- | --- |
| 19 | Toolbar badge with the issue count after a check (empty for zero issues, reset when the tab loads another page). See `tasks/TASK-19.md`. |

## Next: important features (in this order)

1. **Check a selected block of the page.** Let the person pick a part of the page and run the check only there. A mode switch: whole page, by parts, pick on the page; modes 1 and 2 first, mode 3 as a separate task. Plan and open questions: `tasks/TASK-29.md`.
2. **Focus indicator removed (plan first).** An element that gets keyboard focus while nothing visible changes. The ways to find it all have a cost (style sheets from other addresses cannot be read; focusing elements changes the page), so the owner chooses first. Plan and open questions: `tasks/TASK-34.md`.

## Backlog (not now)

- **Automatic check on chosen sites (opt-in).** A switch “check automatically on this site” that asks for the permission for that one site at the moment it is turned on (`optional_host_permissions`), so that the badge updates by itself there. It must stay opt-in per site: checking every page would need access to all sites, which breaks the minimal-permissions promise, costs CPU on every page and would invite a misleading “accessible or not” badge. Needs a decision on the store justification for the optional permission.

- **Manual checklist** for what automation cannot check (tab order, meaning of alt text, form clarity, captions). The state would be kept in `storage`. Needs more thought first.
- **Check the content of iframes.** Same-origin frames are probably possible. Cross-origin frames likely need more than `activeTab`, which conflicts with the minimal-permissions principle. Needs a practical test.
- **Firefox for Android.** After the desktop Firefox version (done: stages 26 and 27, on addons.mozilla.org since 0.2.1), as its own item with its own checks: the popup on a small screen, touch, and how `activeTab` behaves there. Not part of the desktop Firefox work.
- **Check in CI (idea, needs decisions).** A command-line tool and later a GitHub Action that opens given addresses in headless Chromium with Playwright, runs axe-core with the same options and the same dictionary, and prints the same report as Markdown for a pull request comment: issues, items to review by hand and AAA recommendations, grouped by role. It still needs a browser, because axe measures colours and sizes on the rendered page. Suggested by a reader in a LinkedIn conversation in November 2026. Open questions: pages behind a login (a saved session or a login script); which results fail a build (never the manual review or AAA, and a baseline so that old problems do not block every build); a new package or repository and how it shares `src/dictionary` and `src/report` with the extension; the privacy text (it runs on the user's own machines and sends nothing). Ask the person who suggested it what they need before any work.
- **Next/previous element** when one issue affects several elements.
- **More form and focus checks (ideas).** Collected on 8 December 2026, not decided yet:
  - identity and contact fields (name, address, phone) without `autocomplete`; needs word lists in many languages, with a risk of false alarms;
  - an error text that is not linked to its field (`aria-describedby`, `aria-invalid`);
  - fields shown as invalid before the person typed anything;
  - fields filled in by the browser and marked by colour only;
  - a custom modal built from a `div`, and `autofocus` outside a dialog;
  - the same text read twice by a screen reader;
  - swipe areas and carousels that cannot be reached with the keyboard.
- User-defined checks and check sets. Format to be agreed later. (Our own built-in checks started with stage 28.)

## Far plans

- **Design inspection mode.** Sizes, spacing and fonts of the page.

## Once a month: rechecks

Done by the agent at the start of a month, or when the owner asks. Each change found becomes its own pull request; a pinned version is raised only after the owner says yes.

1. **A new axe-core version.** `npm view axe-core version` against the pinned version in `package.json`. Read the release notes, then compare the rules: `node -e "const a=require('axe-core');console.log(a.version,a.getRules().length)"` before and after. A new or removed rule needs a dictionary entry or its removal. Update the version in `THIRD_PARTY_NOTICES.md` (both copies), the notes for the reviewer in `store/firefox.md` and `docs/articles/FACTS.md`, and name the update in the next changelog entry.
2. **Experimental axe rules** (the table below): has any of them lost the `experimental` tag?
3. **Browser support of the CSS properties our own checks read** (the second table below). Look up their status in Web Platform Baseline (https://webstatus.dev). When a property becomes Baseline, the check that reads it may be widened.

Last recheck: 28 November 2026 (axe-core 4.14.0 → 4.14.1, the same 105 rules, the same six experimental rules).

### CSS properties our own checks read

A row is added here with each own check that reads a CSS property which is not yet Baseline.

| Property | Used by | Status on the last recheck |
| --- | --- | --- |
| `caret-color` | `plain-caret-hidden`, `plain-caret-contrast` | Read in all browsers we support. No change needed. |
| `caret-animation` | not read since stage 35 | Not Baseline. `plain-caret-animation` now reads the running animations of a field (`getAnimations()`), which every browser we support has, so it works in Firefox too. `manual` alone only stops the blinking and is not reported. |
| `caret-shape` | not checked yet | Not Baseline. The source article says Chromium behind a flag; Chromium 156 reads it. Recheck whether a `block` or `underscore` caret needs a check (its contrast against the covered text). |

## Experimental axe rules: recheck later

These rules are off by default in axe because they are experimental. We do not enable them. Recheck them whenever axe-core is updated: if a rule no longer carries the `experimental` tag, evaluate it for inclusion (run it on real pages, look for false positives, then write a dictionary entry).

| Rule | Category |
| --- | --- |
| `css-orientation-lock` | structure (WCAG 1.3.4) |
| `focus-order-semantics` | keyboard (best practice) |
| `hidden-content` | structure (best practice) |
| `p-as-heading` | semantics (WCAG 1.3.1) |
| `table-fake-caption` | tables (WCAG 1.3.1) |
| `td-has-header` | tables (WCAG 1.3.1) |

How to recheck: `node -e "const a=require('axe-core');console.log(a.getRules().filter(r=>r.tags.includes('experimental')).map(r=>r.ruleId))"`.

## Not planned

Five rules that axe itself has deprecated and turned off: `aria-roledescription`, `audio-caption`, `duplicate-id`, `duplicate-id-active`, `landmark-complementary-is-top-level`.
