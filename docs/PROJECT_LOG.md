# Project log

State of the project on 31 December 2026 (the status table; the rest was first written on 29 October 2026), the decisions behind it, and verifiable facts for writing about it. Facts come from the repository and from checks that can be run again; where a number was measured by a script outside the repository, the script is named.

## Where things stand

| Part | State |
| --- | --- |
| Extension (this repository) | Version 0.2.9 (`tasks/TASK-50.md`, 31 December 2026) is prepared and not yet sent to the stores: two checks, for email and telephone fields without `autocomplete` and for fields that share a label, 114 rules in all, plugin 0.1.3. Version 0.2.8 is on addons.mozilla.org since 30 December 2026 and under review in the Chrome Web Store, which still has 0.2.7. New in 0.2.8 (`tasks/TASK-49.md`): two checks for what disappears in forced colors and a tenth item of the manual checklist. New in 0.2.7 (`tasks/TASK-48.md`): links to the rules on the website, links with the same text in the AAA block, corrected texts. It explains 112 rules: 90 axe-core defaults, `target-size`, 3 AAA rules and 18 checks of our own (16 only ask for a manual review, 2 are AAA recommendations). New in 0.2.6: four own checks (`tasks/TASK-39.md` to `tasks/TASK-42.md`), CSV and JSON export (`tasks/TASK-43.md`), a ticket for one finding (`tasks/TASK-44.md`) and the manual checklist (`tasks/TASK-45.md`). 416 Vitest and 129 browser tests on 27 December 2026. The history of versions is in `CHANGELOG.md`, the plan in `docs/ROADMAP.md`. All commits are authored by the owner with the GitHub noreply address. |
| Website (`plain-a11y-site` repository) | Deployed on Cloudflare Workers at `a11y-ext.bereg.dev`. Pushes to `main` deploy by themselves. `workers.dev` and preview URLs are switched off in `wrangler.jsonc`. For a pull request branch Cloudflare runs `npx wrangler preview`, which needs a `previews` block in that file, even an empty one; the check failed on every branch until the block was added on 28 December 2026. 178 tests (23 December 2026). The page `/rules` lists every rule and is made from the dictionary (`tasks/TASK-47.md`). |
| GitHub | Both repositories are public (made public on 29 October 2026). `main` is protected in both by a ruleset: changes only through a pull request, no force-push, no deletion (0 approvals, because the owner is the only maintainer; the owner merges). Two-factor authentication is on for the owner's account. The history was rewritten on 29 October 2026: every commit now uses `16078757+KonstantinBeregovoy@users.noreply.github.com`, no personal email is left in the history. |
| Name | “Plain A11y” checked by search: no exact match in Chrome Web Store, Firefox Add-ons, npm, PyPI. Close names: Plainwork (Accessibility Report), Omi A11Y, A11Y Audit, A11yTrail. The mark “A11Y” exists in the US (class 42), see the log below. WIPO and USPTO were not searched directly. |
| Contact | `contact@bereg.dev` (Cloudflare Email Routing to the owner's mailbox, tested). It is in the privacy policy (`PRIVACY.md` and the website) and in `store/listing.md`. |
| Chrome Web Store | Live since 30 October 2026: https://chromewebstore.google.com/detail/plain-a11y/cnldihaficjignkhpgodanceilllbjfb . Version 0.2.7 since 27 December 2026; 0.2.8 was sent on 30 December 2026 and is under review. The website links to it. |
| Project card | Done: the page of the project in the `bereg.dev` portfolio (`src/content/projects/plain-a11y.md`). |
| Firefox | Live on addons.mozilla.org since version 0.2.1 (14 November 2026): https://addons.mozilla.org/en-US/firefox/addon/plain-a11y/ . Desktop Firefox 140 or newer; version 0.2.8 since 30 December 2026. How to build and send it: `docs/FIREFOX.md`. From 0.2.5 the package is also marked for Firefox for Android 142 or newer (`tasks/TASK-37.md`); the owner checks it on a phone once that version is on AMO. |
| Claude Code plugin | `plugin/plain-a11y` (version 0.1.2 with release 0.2.8, `tasks/TASK-46.md`) is in `main` since 21 December 2026 and installs from this repository: `claude plugin marketplace add KonstantinBeregovoy/plain-a11y`, then `claude plugin install plain-a11y@plain-a11y`. The home page of the website has a section about it. The Anthropic plugin directory refuses it for now: scripts and Bash are allowed only for Verified organizations. The owner proved `bereg.dev` and asked for Verified status on 21 December 2026 (case `CASE-AFB4861B`, open; the answer shows only on the case page in the developer portal). |
| Testing by a person with a screen reader and a keyboard | First short run done on 29 October (logo, check, highlight). The full list in `docs/a11y-checklist.md` is not done. It is planned after publishing. |

### What is left, in order

1. Each release follows the routine for two stores in `tasks/TASK-27.md`: merge, build the archives from `main`, upload them to both stores, date the version in `CHANGELOG.md` and on the website when a store approves it, then a tag and a GitHub release with the archives.
2. After a release: install from each store in a normal profile and repeat the quick check.
3. The owner's full manual check with a keyboard, NVDA and VoiceOver, and the real cases of “Show on page” that still miss (page, issue, what happens; the issue template in `.github/ISSUE_TEMPLATE/` collects them), then fixes.
4. The article series (`docs/articles/`, seven drafts, `FACTS.md`, numbers as of 12 December 2026): add covers, publish one by one on bereg.dev (none is there yet) with a LinkedIn teaser. To do first: the owner sends the links of the posts about Plain A11y already on LinkedIn, so that one list shows what is published and what is not. No post about 0.2.4 is written yet.
5. Turn on secret scanning, push protection and Dependabot alerts in both repositories (the owner's settings).
6. Next stages: see “Next” and “Website” in `docs/ROADMAP.md`. On 23 December 2026: stage 1 of `tasks/TASK-47.md` (the page `/rules`) is done, stage 2 (pages for the own checks) waits for a decision of the owner; the post about 0.2.6 and the plugin is planned in `docs/articles/POST-0-2-6-PLAN.md`.

### What only the owner can do

1. Settings on GitHub and Cloudflare, the Chrome Web Store account, making the repositories public.
2. The full manual check with a keyboard, NVDA and VoiceOver.
3. A direct search of the name in WIPO and USPTO (optional).

## Decisions and why

1. **axe-core, not own rules.** Writing and keeping accessibility rules is expensive and error-prone. The extension only changes what the result looks like. The version is pinned to an exact number, because rules change between versions. Since stage 28 own checks run as axe rules beside them (three of the text cursor, from stage 30 one of buttons and links named only by the title inside their icon, from stages 32 and 33 two of placeholders and two of sign-in fields, and from stage 34 two of the focus indicator, read from the page's style sheets without moving focus). Stage 38 added the first own check outside axe: lost focus, which the content script watches over time from the first check until the page is reloaded. Stages 39 to 42 added pasting in sign-in fields, error messages not linked to their field, endless motion and the edge of form fields, and stage 49 what disappears in forced colors. They ask for a manual review; the motion check is the one own AAA check and goes to the AAA block.
2. **Three permissions only** (`activeTab`, `scripting`, `storage`), no access to all sites, no network requests, no remote code. A test fails if this changes.
3. **No backend, accounts or analytics in the extension.** The product promise and the privacy policy are one sentence long because of it.
4. **Plain language for every rule.** All 112 rules the extension runs (90 axe defaults, `target-size`, 3 AAA rules and 18 own checks) have a title, who is affected and how to fix it, and a role (Design, Content or Code). A test compares the dictionary with the rules of the installed axe-core, so a missing or extra entry fails.
5. **Honest limits.** An empty result says that automation covers only part of the requirements. Unclear cases go to “Needs manual review” and are not counted as issues. The icon has no check mark, because a check mark means “passed”.
6. **No automatic “accessible or not” badge.** Checking every page needs access to all sites, costs CPU, and a green badge would claim more than automation can. A badge after a check is there (stage 19, changed in stage 24): a red number of elements with issues, or a yellow “!” when only a manual review or AAA recommendations are left, and nothing when nothing is found. An opt-in per-site auto check is in the roadmap.
7. **English only.** The interface, the dictionary, the report and the documents. This includes the process files (`SPEC.md`, `AGENTS.md`, `tasks/`), translated in stage 18; the earlier Russian versions stay in the git history.
8. **MIT license.** Axe-core is MPL-2.0 and stays unchanged; its license and source link ship inside the package.
9. **The website is a separate static repository.** Plain HTML and CSS, no scripts, a strict Content Security Policy, meant to be deployed as Cloudflare Workers static assets like bereg.dev. Its design follows bereg.dev (dark “Engineering Blueprint”, IBM Plex).
10. **The icon is the letters AA** on the paper color of the owner's posts (`#f2eee3`) in near-black ink (`#17181a`), contrast 15.3:1.
11. **Visits to the website are counted, the extension counts nothing.** Cloudflare Web Analytics is on for the whole `bereg.dev` domain (automatic setup, visits from the EU excluded), so its script is added to every page of the site. The site says so on every page and in its privacy policy, and its Content Security Policy allows exactly the Cloudflare script and the site's own `/cdn-cgi/rum`. The extension's promise is unchanged: it collects nothing and sends nothing.
12. **`main` changes only through a pull request** in both repositories, so that nothing reaches the website without the owner reading it (the website deploys on every merge).

## Facts for the article

| Fact | Value | How to check |
| --- | --- | --- |
| Axe-core version and rules | 4.14.0, 105 rules, 90 on by default | `node -e "const a=require('axe-core');console.log(a.getRules().length)"` |
| Rules with a plain-language entry | 94 (90 by default, `target-size`, and 3 AAA rules) | `tests/dictionary.test.ts` |
| Source | 25 files, about 2,700 lines of TypeScript, TSX and CSS | `git ls-files src` |
| Tests | 397 Vitest tests on 23 December 2026, 118 browser tests (`npm run test:e2e`); 178 more in the website repository | `npm run test` |
| Package size | 281 KB zip, of which the axe-core content script is 653 KB unpacked | `npm run zip` |
| Permissions | `activeTab`, `scripting`, `storage`; no host permissions | `.output/chrome-mv3/manifest.json` |
| Runtime dependencies | axe-core, react, react-dom | `package.json` |
| Stages | 25 task files with acceptance criteria; the later ones end with a results section | `tasks/` |
| Popup states audited with axe in a real browser | 14 (7 states, light and dark), plus 4 for manual review, 4 for the AAA block and 2 for the frame note: 0 violations | scripts outside the repository, see below |
| Website audit | 4 pages, widths 1280 and 320, 16 runs: 0 violations, no horizontal scroll, no policy violations | script outside the repository |
| Network requests of the extension | 0 | `tests/package.test.ts` forbids `fetch`, XHR and friends; a browser run showed no external requests |

The scripts that run the built extension in Chromium were kept outside the repository on purpose; moving them into the repository (Playwright) is in the roadmap.

## What the checks caught

These are the useful stories: each one was found by a check, not by reading the code.

1. **A permission nobody asked for.** The build tool added `host_permissions: <all_urls>` to the manifest, because the content script declared `matches`. Found by reading the built manifest. Fixed, and a test now pins the permission list.
2. **A folder name that broke the build.** The build tool treated `src/dictionary/index.ts` as an extension entry point. Fixed by renaming the file.
3. **A disabled button dropped keyboard focus.** While a check ran, the “Check page” button became `disabled` and focus fell to the page body. Axe did not report it; a keyboard run did. Fixed with `aria-disabled`, and a regression test.
4. **Two hidden network paths.** Axe-core downloads the stylesheets of the page when `preload` is on, and the bundler's module-preload polyfill calls `fetch`. Found by scanning the built package. Both are switched off and a test guards them.
5. **An empty `style=""` left on the page.** After “Show on page” and removing the highlight, Chrome left an empty `style` attribute, so the page was not exactly as before. The unit test with jsdom could not see it, and earlier browser checks hid it because they read the attribute between the steps. Found in a regression run that did not read it. Fixed, with a test that imitates the browser behavior.
6. **A defect that was not real.** The architecture review claimed that an old content script would break after an extension update. An experiment (disable and enable the extension, check again) showed that it works, so no code was changed. The note stays in `tasks/TASK-7.md`.
7. **Documents that were not true any more.** After a feature the privacy policy still said that only one setting is saved; the README still said the dictionary covers 10 rules. Found while writing the next document.
8. **White text on a white button.** On the website the hero button had a white label on a white background. Axe could only say “incomplete”, because of a background gradient; the thumbnail of the page showed it. Fixed, and the gradient was replaced by a flat color so that contrast can be measured.
9. **Colors outside the brand.** The first screenshots and icon used a blue that is not in the owner's palette. Re-made in the palette of bereg.dev and of the posts.

10. **Highlight that points at nothing.** The first manual run showed that “Show on page” did not outline every element. A test page with 12 typical problems, run in Chromium with the built extension, showed why: elements with no visible area (an empty icon link is 0 by 0 px, the elements in the page head are not drawn) get no visible outline. Stage 17 outlines the nearest visible parent, or says that nothing can be outlined. The same run showed a false alarm: a leftover `style=""` that looked like a defect came from the screenshot taken with Playwright during the highlight, not from the extension. Without the screenshot the markup matched.
11. **Firefox says nothing when focus is lost.** The lost focus check was built on the `focusout` event, which Chromium 156 fires when the focused element is removed. Firefox 163 fires nothing then, so the check found no loss there. Found by running the same cases in Firefox with the built extension before release. The check now also watches changes of the page (`tasks/TASK-38.md`).

## About the name

The mark “A11Y” is registered in the US (Reg. 4824150, class 42, owner AudioEye according to TMview, on the Supplemental Register). That register is for descriptive marks, so the protection is weak, but it is not legal advice. “Plain” and “A11y” are both descriptive, so “Plain A11y” will be hard to protect as a mark.

## How the work was organized

- A package of rules for the agent (`SPEC.md`, `AGENTS.md`) and one task file per stage, with a goal, steps, acceptance criteria and a “do not” list. Stages 7 to 16 were planned together with the owner and written the same way.
- One stage per run. At the end of each task file: what was done, what deviated, which roles are uncertain.
- Every claim is checked in a real Chromium with the built extension before it is reported. Unit tests alone were not enough in several of the stories above.
- The owner decides on the visible things: roles of uncertain rules, wording, icon, colors, what goes public.

## How to regenerate things

| What | Command |
| --- | --- |
| Check everything | `npm run typecheck && npm run test && npm run build` |
| Package for the store | `npm run zip` |
| Icons from `scripts/icon.svg` (and the plugin icon) | `npm run icons` |
| The check file of the Claude Code plugin | `npm run build:skill` |
| Store screenshots (needs Playwright, see the script header) | `node scripts/make-screenshots.cjs` |
| Website images | `npm run site-assets -- <site repository>/public/assets` |
| The rules page of the website | `npm run site-rules -- <site repository>/data/rules.json`, then `npm run rules` in the site repository |
