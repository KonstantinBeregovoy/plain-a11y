# TASK-47: A page on the website with every rule in plain language (plan)

Goal: one page, `https://a11y-ext.bereg.dev/rules`, that lists all 110 rules of the extension: what is wrong, who is affected, how to fix it and whose task it is. Every rule has its own link, such as `/rules#image-alt`, to use in a post, a ticket or a conversation.

Status: stage 1 is done (23 December 2026), see “Results of stage 1” at the end. Stage 2 below is a separate decision.

## Owner's decisions (23 December 2026)
1. One reference page with all rules comes first.
2. The post about version 0.2.6 and the Claude Code plugin is a task of its own: `docs/articles/POST-0-2-6-PLAN.md`.
3. Each of the two is done in a chat of its own.

## Why one page and not a page for every rule
`docs/ROADMAP.md` says “a page for every rule”. Measured on 23 December 2026: title, who is affected and how to fix it are together 39 words for a rule at the median (26 at least, 109 at most). 110 pages that are almost empty help nobody, and search engines are likely to treat them as thin. All texts on one page are about as long as an article and easy to search with the browser.

What to expect: a reference, not a source of traffic. The standard rules are already described in many places. The page shows the work behind “110 rules” and gives other texts something to link to.

## Facts measured on `main` (version 0.2.6)
- 110 rules in `src/dictionary/dictionary.ts`: 90 axe-core defaults, `target-size`, 3 AAA rules of axe and 16 own checks (14 for manual review, 2 AAA). Titles are unique.
- Roles: 80 code, 16 content, 14 design.
- WCAG criteria are not in the dictionary. They come from the tags of the rules in axe (`axe.getRules()` after `axe.configure(OWN_RULES_SPEC)`) through `wcagCriteria()` in `src/report/violations.ts`.
- 31 different criteria: the 25 at levels A and AA that the home page counts, and 6 at level AAA (1.4.6, 2.1.3, 2.2.4, 2.3.3, 2.4.9, 3.2.5). A test can hold the two pages together.
- 28 rules have no criterion in their tags. `plain-focus-lost` is not an axe rule (`src/content/focusWatch.ts`) and has no criterion in the code either. Do not invent one: these 29 go to a group “No single WCAG criterion”.
- 5 rules belong to more than one principle: `link-name`, `aria-hidden-body`, `area-alt`, `input-image-alt`, `meta-refresh-no-exceptions`. Each rule is on the page once, under its first criterion, and names all of them.

## Plan, stage 1
1. **Data (this repository).** A script, for example `npm run site-rules -- <path to plain-a11y-site>/data/rules.json`, writes the version of the extension and for every rule: id, title, who is affected, how to fix it, role, criteria, the group of the result (issue, manual review, AAA) and whether the check is our own. It reads the sources, so no text is copied by hand. No new dependency: `runnerImport` of Vite, which the project already has through WXT, can load the TypeScript sources (checked: Vite 8.3.5 has it; not tried on these files). The group comes from `AAA_BLOCK_RULE_IDS`, from `REVIEW_ONLY_RULES` and from the own checks. A rule of axe can also give items to review when it cannot tell; the page says so once, in the introduction.
2. **Page (website repository).** A script, for example `scripts/make-rules.mjs`, makes `public/rules.html` from `data/rules.json`. Both files are committed, like the copy of Bereg DS, so Cloudflare still has no build step. `data/` is outside `public/`, so it is not published.
3. **Content of the page.** A short introduction (what the page is, the version, the honest limit: an empty result does not mean a page is accessible), a table of contents, four groups by WCAG principle and the group without a criterion. For every rule: the title as a heading with the rule id as its anchor, who is affected, how to fix it, the role, the criteria with links to W3C, the group of the result, a mark on our own checks.
4. **Links.** From the home page next to “110 rules”, from the footer of every page, in `sitemap.xml` and `llms.txt`. The main navigation keeps its five links (a test holds that).
5. **Tests, website:** the page equals what the script makes from the data; 110 rules, unique ids; every anchor of the table of contents has a target; the A and AA criteria are the 25 of the home page; the existing tests take the new page (`PAGES`, `INDEXED`, the footer, the rows of the accessibility statement). **Tests, this repository:** the exported data has every rule of the dictionary with a role and a group.
6. **Checks:** the page with the skill (`plugin/plain-a11y/skills/check-accessibility/scripts/check.mjs`) on a local server, 0 issues expected; no sideways scroll at 320 and 1280 pixels; the keyboard. A new dated row in the accessibility statement. Avoid the DS parts with large pseudo-elements, which send text to manual review (see “Design” in the README of the website).
7. **Documents:** `docs/ROADMAP.md` (the item “A page for every rule” becomes this task and stage 2; versions 0.2.5 and 0.2.6 are in the stores), `docs/PROJECT_LOG.md` (its table still names version 0.2.4), the README of the website (the new file and command), and a step in the release routine: run the script when the rules or their texts change.

Two pull requests, one in each repository. The extension itself does not change, so there is no new version. A merge in the website repository deploys the site.

## Not in stage 1
- Search or filters on the page: the Content Security Policy of the site forbids scripts. The table of contents and the search of the browser do the job.
- Links from the popup to the page: that is a change of the extension and a new version.
- A changelog entry on the site: the extension does not change.

## Stage 2 (a separate decision)
Pages of their own where there is something to tell. First the 16 own checks: nobody else has these texts, and they show the owner's own work best. Then the 10 most common problems. Each page: an example in code, wrong and right; what the check looks at; what it cannot see and why (the task files of each check have this); how to check by hand. The agent writes, the owner reads and corrects.

## Acceptance criteria
- `npm run typecheck`, `npm run test` and `npm run build` pass here; `npm test` passes in the website repository.
- All 110 rules are on the page once, with the words of the dictionary, and `/rules#<rule id>` opens the rule.
- Changing a text in `data/rules.json` without making the page again fails a test.
- The page has 0 issues in Plain A11y and no sideways scroll at 320 pixels.
- No new dependency, no script on the site.

## Questions for the owner
None before the start. Choices made in the plan, which the owner can change: the address `/rules`, grouping by WCAG principle (not by role), and no sixth link in the main navigation.

## Results of stage 1
1. **Data.** `scripts/siteRules.ts` builds the data from the sources, `scripts/make-site-rules.mjs` (`npm run site-rules`) loads it with `runnerImport` of Vite and writes `data/rules.json` in the website repository. No new dependency. `runnerImport` is marked experimental in Vite 8, so a new Vite version may need a change here.
2. **Page.** `scripts/make-rules.mjs` (`npm run rules` in the website repository) makes `public/rules.html`. The names, levels and addresses of the 31 criteria were compared with https://www.w3.org/WAI/WCAG22/wcag.json, and all 31 W3C pages answer. The rules of a group are in the order of their first criterion. The list of rules of each group in the contents is closed until opened, so that the keyboard does not have to pass 110 links.
3. **A change from the plan: 10 more rules under “Needs manual review”.** The plan took the group only from `REVIEW_ONLY_RULES` and the own checks. But 10 rules of axe never fail, they always ask for a review: `aria-braille-equivalent`, `bypass`, `duplicate-id-aria`, `form-field-multiple-labels`, `frame-tested`, `frame-title-unique`, `no-autoplay-audio`, `server-side-image-map`, `th-has-data-cells` and `video-caption`. The page would have called them issues. Found in the documentation of axe-core 4.14.1 and checked in Chromium on a page that has all these problems. The list is in `scripts/siteRules.ts`, and a test runs axe on such a page. The page has 80 rules under issues, 25 under manual review and 5 under AAA.
4. **`scrollable-region-focusable`** has two criteria too (2.1.1 and 2.1.3), of the same principle, so the list of five rules with more than one principle stays right.
5. **Checks.** Plain A11y 0.2.6 on all 8 pages of the site at 1280, 375 and 320 pixels: 0 issues, no sideways scroll; `/rules` has nothing to review either, also with every list of the contents open. By keyboard: every stop has the 3 px outline, the lists open with Enter, a link to a rule moves to it. Changing a text in `data/rules.json` fails two tests. The accessibility statement has the new numbers for every page.

## Questions for the owner after stage 1
Both are answered in `tasks/TASK-48.md`: the findings are shown in the AAA block, and 0.2.5 is dated 18 December 2026.

1. `identical-links-same-purpose` (AAA) never shows anything in the extension: axe only asks for a review for it, and the unclear results of AAA rules are dropped (noted in `tasks/TASK-15.md`). The page lists it under “AAA recommendations”, like the home page does. Show its findings in the AAA block, or take the rule out? Both change the extension, so nothing was changed here.
2. `CHANGELOG.md` and the changelog page still say “under review” for 0.2.5, but the version is public on addons.mozilla.org. Which date should it get?
