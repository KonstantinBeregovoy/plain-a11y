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

## Done: stages 28, 30, 31, 32, 33, 34, 35, 36, 37 and 38

| Stage | What |
| --- | --- |
| 38 | Lost focus: the focused element is removed or hidden and focus falls back to the page. Watched by the content script from the first check until the page is reloaded, review-only, with a grace time of one second; an address change is not counted. Probed on TodoMVC, MUI X Data Grid and Ant Design first. See `tasks/TASK-38.md`. |
| 37 | Firefox for Android 142 or newer: the Firefox package says it works there (`gecko_android`), and the popup takes the width of a phone screen. The owner checks it on a phone once 0.2.5 is on AMO. See `tasks/TASK-37.md` and `docs/FIREFOX.md`. |
| 36 | The hidden text cursor check no longer reports a cursor that the page makes blink by animating its color: the check read the color of the current frame, so in about half of the checks such a field was reported as hidden, in Chrome and in Firefox. It now gets only the item for an animated cursor. See `tasks/TASK-36.md`. |
| 34 | The first check of release 0.2.5: focusable elements whose focus outline the page's style sheets take away without another sign (WCAG 2.4.7), review-only, read from the style sheets without moving focus, with one “cannot tell” item for style sheets from other addresses. Measured on twelve real pages first. See `tasks/TASK-34.md`. |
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

The order was agreed with the owner on 13 December 2026 (after a review of other accessibility tools, ideas only). Each release is one set of own checks or one feature, with its own task file; 0.2.6 has both, as the owner decided on 18 December 2026.

1. **Release 0.2.5: what is in `main`.** The owner decided on 18 December 2026 to release what is done and to move the four other own checks to 0.2.6.
   - ~~**Focus indicator removed** (WCAG 2.4.7)~~: done in stage 34 (`tasks/TASK-34.md`).
   - ~~**A blinking text cursor reported as hidden**~~: fixed in stage 36 (`tasks/TASK-36.md`).
   - ~~**Firefox for Android**~~: done in stage 37 (`tasks/TASK-37.md`).
   - ~~**Lost focus**~~: done in stage 38 (`tasks/TASK-38.md`).
2. **Release 0.2.6: more checks of our own, and the result outside the popup.** Done on 18 December 2026, in one pull request; in both stores (checked on 23 December 2026).
   - Own checks, review-only like the others, except the motion check (an AAA check, shown in the AAA block): they go to “Needs manual review”, never to the issues. Each one gets a task file with what can and cannot be found, a fixture page, unit and browser tests and a check in Firefox.
     - ~~**Sign-in fields that block pasting** (WCAG 3.3.8)~~: done in stage 39 (`tasks/TASK-39.md`).
     - ~~**An error text not linked to its field** (WCAG 3.3.1)~~: done in stage 40 (`tasks/TASK-40.md`).
     - ~~**Motion that ignores reduced motion** (WCAG 2.3.3, AAA, so in the AAA block)~~: done in stage 41 (`tasks/TASK-41.md`).
     - ~~**Form field border below 3:1** (WCAG 1.4.11)~~: done in stage 42 (`tasks/TASK-42.md`).
   - ~~Export the result as CSV and as JSON, next to the Markdown report~~: done in stage 43 (`tasks/TASK-43.md`).
   - ~~Copy one finding as a ticket~~: done in stage 44 (`tasks/TASK-44.md`).
   - ~~A manual checklist for what automation cannot check~~: done in stage 45 (`tasks/TASK-45.md`); the owner chose `storage.session` on 18 December 2026.
3. **A Claude Code skill with the same checks.** Stage 46, started on 21 December 2026 at the owner's request: a plugin in `plugin/plain-a11y` that runs the checks of the extension on a page under development, installable from this repository and to be submitted to the Anthropic plugin directory by the owner (`tasks/TASK-46.md`). It is a first base for the “Check in CI” idea in the backlog.
4. **Release 0.2.7: links to the rules.** Stage 48, done on 25 December 2026 (`tasks/TASK-48.md`): “Learn more” on every finding, links with the same text in the AAA block, twelve corrected rule texts.
5. **Release 0.2.8: forced colors.** Stage 49, done on 27 December 2026 (`tasks/TASK-49.md`): focus signs and field edges that disappear in a contrast theme, and a tenth item of “Check by hand”.
6. **Release 0.2.9: contact fields and shared labels.** Stage 50, done on 31 December 2026 (`tasks/TASK-50.md`): email and telephone fields without `autocomplete`, and fields inside a label that belongs to another control.
7. **Check a selected block of the page.** Let the person pick a part of the page and run the check only there. A mode switch: whole page, by parts, pick on the page; modes 1 and 2 first, mode 3 as a separate task. Plan and open questions: `tasks/TASK-29.md`. It was first in this list until 13 December 2026; the owner may move it back.

## Website (plain-a11y-site)

1. **Done on 13 December 2026:** #18 (the laws page `/laws`, the accessibility statement `/accessibility`, the first check in four steps), #19 (the site on Bereg DS 1.6.0: a shorter menu, the grid in the side margins, rem sizes, “The same problem, two reports”, WCAG coverage) and #20 (site checks in GitHub Actions) are merged. With release 0.2.5: the changelog page and the WCAG coverage get the new checks. With release 0.2.6 the same, in a pull request next to the one of the extension.
2. **After Bereg DS draws the corner ticks of cards and the line under section heads without large pseudo-elements** (a task given in the Bereg DS chat on 13 December 2026): `npm install --save-dev --save-exact bereg-ds@<version>`, `npm run ds`, `npm test`, check the home page with Plain A11y (expected: 0 texts to review instead of 50, 45 on a phone) and update the accessibility statement.
3. **A page with every rule** (stage 47, `tasks/TASK-47.md`). Stage 1, done on 23 December 2026: one page, `/rules`, with every rule (110 then, 112 from 0.2.8) grouped by WCAG principle, made by a script from the dictionary, each rule with its own link (`/rules#image-alt`). It replaces the idea of a page for every rule: 110 pages of about 40 words each would help nobody. Stage 2, a separate decision of the owner: pages of their own for the 16 own checks first, then for the 10 most common problems.
4. **A public test page with planted problems and an answer key**, made from the fixture pages, so that anyone can see what the extension finds (idea).
5. The accessibility statement is dated: run the check again and update the table when a page changes.

## Backlog (not now)

- **Automatic check on chosen sites (opt-in).** A switch “check automatically on this site” that asks for the permission for that one site at the moment it is turned on (`optional_host_permissions`), so that the badge updates by itself there. It must stay opt-in per site: checking every page would need access to all sites, which breaks the minimal-permissions promise, costs CPU on every page and would invite a misleading “accessible or not” badge. Needs a decision on the store justification for the optional permission.

- **Check the content of iframes.** Same-origin frames are probably possible. Cross-origin frames likely need more than `activeTab`, which conflicts with the minimal-permissions principle. Needs a practical test.
- **Check in CI (idea, needs decisions).** A command-line tool and later a GitHub Action that opens given addresses in headless Chromium with Playwright, runs axe-core with the same options and the same dictionary, and prints the same report as Markdown for a pull request comment: issues, items to review by hand and AAA recommendations, grouped by role. It still needs a browser, because axe measures colours and sizes on the rendered page. Suggested by a reader in a LinkedIn conversation in November 2026. Open questions: pages behind a login (a saved session or a login script); which results fail a build (never the manual review or AAA, and a baseline so that old problems do not block every build); a new package or repository and how it shares `src/dictionary` and `src/report` with the extension; the privacy text (it runs on the user's own machines and sends nothing). Ask the person who suggested it what they need before any work.
- **Next/previous element** when one issue affects several elements.
- **More form and focus checks (ideas).** Collected on 8 December 2026, not decided yet:
  - identity fields such as name and address without `autocomplete`; needs word lists in many languages, with a risk of false alarms (email and telephone fields are done in stage 50: their type is enough);
  - fields shown as invalid before the person typed anything;
  - fields filled in by the browser and marked by colour only;
  - a custom modal built from a `div`, and `autofocus` outside a dialog;
  - the same text read twice by a screen reader;
  - swipe areas and carousels that cannot be reached with the keyboard.
- **Choose what to check:** the WCAG level (A, AA, AAA) and optional best-practice rules, as a setting (idea, 13 December 2026).
- User-defined checks and check sets. Format to be agreed later. (Our own built-in checks started with stage 28.)

## Far plans

- **Design inspection mode.** Sizes, spacing and fonts of the page.

## Once a month: rechecks

Done by the agent at the start of a month, or when the owner asks. Each change found becomes its own pull request; a pinned version is raised only after the owner says yes.

1. **A new axe-core version.** `npm view axe-core version` against the pinned version in `package.json`. Read the release notes, then compare the rules: `node -e "const a=require('axe-core');console.log(a.version,a.getRules().length)"` before and after. A new or removed rule needs a dictionary entry or its removal. Check the list `AXE_REVIEW_RULE_IDS` in `scripts/siteRules.ts` against the column “Issue Type” of `doc/rule-descriptions.md` in axe-core, then make the page `/rules` of the website again (`npm run site-rules`). Update the version in `THIRD_PARTY_NOTICES.md` (both copies), the notes for the reviewer in `store/firefox.md` and `docs/articles/FACTS.md`, and name the update in the next changelog entry.
2. **Experimental axe rules** (the table below): has any of them lost the `experimental` tag?
3. **Browser support of the CSS properties our own checks read** (the second table below). Look up their status in Web Platform Baseline (https://webstatus.dev). When a property becomes Baseline, the check that reads it may be widened.
4. **The laws page of the website** (`public/laws.html` in plain-a11y-site, checked on 13 December 2026). Open each source again. Watch for: EN 301 549 V4.1.1 (WCAG 2.2 AA) cited in the Official Journal of the EU, the ADA Title II dates (26 April 2027 and 2028), new rules in Canada and the UK. Update the text and the date on the page.
5. **Bereg DS.** `npm view bereg-ds version` against the version pinned in plain-a11y-site. A new version: `npm install --save-dev --save-exact bereg-ds@<version>`, `npm run ds`, `npm test`, a look at the pages, and a pull request.

Last recheck: 28 November 2026 (axe-core 4.14.0 → 4.14.1, the same 105 rules, the same six experimental rules).

### CSS properties our own checks read

A row is added here with each own check that reads a CSS property which is not yet Baseline.

| Property | Used by | Status on the last recheck |
| --- | --- | --- |
| `caret-color` | `plain-caret-hidden`, `plain-caret-contrast` | Read in all browsers we support. No change needed. |
| `caret-animation` | not read since stage 35 | Not Baseline. `plain-caret-animation` now reads the running animations of a field (`getAnimations()`), which every browser we support has, so it works in Firefox too. `manual` alone only stops the blinking and is not reported. |
| `caret-shape` | not checked yet | Not Baseline. The source article says Chromium behind a flag; Chromium 156 reads it. Recheck whether a `block` or `underscore` caret needs a check (its contrast against the covered text). |
| `forced-color-adjust` | `plain-focus-forced-colors`, `plain-field-forced-colors` | Read in Chromium and Firefox (27 December 2026). No change needed. |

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
