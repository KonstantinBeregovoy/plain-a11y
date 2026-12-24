# TASK-48: Release 0.2.7: links to the rules, links with the same text, corrected rule texts

Goal: a person who wants to read more about a finding gets to the rule on the website in one click; the AAA rule about links with the same text starts to show what it finds; twelve rule texts that were wrong or unclear are corrected.

Approved by the owner on 25 December 2026, as one release and one pull request per repository.

## What to do
1. **“Learn more” on every finding.** An ordinary link next to “Copy as ticket” that opens `https://a11y-ext.bereg.dev/rules#<rule id>`, always in a new tab. Nothing is loaded until it is pressed. A rule outside the dictionary has no place on that page, so it has no link. The link is not put into the texts of a finding, the report, the files or the ticket.
2. **`identical-links-same-purpose` in the AAA block.** axe never fails this rule, it only marks it as unclear, and until now the unclear results of AAA rules were dropped, so the rule never showed anything (`tasks/TASK-15.md`, `tasks/TASK-47.md`). Now its unclear results go to the “AAA recommendations” block, and only its own: the unclear results of enhanced contrast would flood the block. axe names the first link of each group and points to the others; the finding counts, outlines and lists all of them.
3. **Rule texts.** Corrected after reading all 110 (the table below).
4. **Release:** version 0.2.7, changelog, privacy policy, store texts, documents, the check file of the Claude Code plugin, the page `/rules` of the website. The date of 0.2.5.

## Corrected texts

| Rule | What was wrong |
| --- | --- |
| `frame-tested` | Advised to let the check run inside the frame, which Plain A11y cannot do |
| `image-redundant-alt` | Advised to remove the description; without the `alt` attribute the image gets the issue `image-alt` (tried in Chromium) |
| `color-contrast`, `color-contrast-enhanced` | No numbers to aim for, and the advice was the wrong way round for light text on a dark background |
| `td-headers-attr` | Said that the header does not exist; the rule also fires when the cell points to an ordinary cell (tried in Chromium) |
| `aria-valid-attr-value` | The wrong value read like an example of the right one |
| `video-caption` | Said that video platforms can add captions to the file |
| `meta-viewport` | Said that zooming is disabled; the rule also fires when it is limited to less than 200% |
| `label` | Named keyboard users, who see the field like everyone else |
| `valid-lang` | Unclear title |
| `plain-placeholder-label` | British spelling, the other texts are American |
| `identical-links-same-purpose` | The addresses do differ, but whether the pages serve one purpose is for a person to decide |

## Do not
Add a permission or a dependency. Load anything from the website. Show the unclear results of other AAA rules. Put links into the reports.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e` pass.
- Every finding of a dictionary rule has the link, with a name of its own that says that a new tab opens, reached by keyboard, at least 24 by 24 pixels, with a contrast of at least 4.5:1 in both color schemes.
- On a page with three “Read more” links to three addresses the AAA block has one finding with three elements; two links to one address give nothing.
- The same results in Firefox and in the Claude Code plugin.

## Results
1. **Links.** `rulePageUrl` in `src/dictionary/dictionary.ts` gives the address, `LearnMoreLink` in `src/popup/IssueGroups.tsx` shows it in all three lists. The visible text is “Learn more ↗”; the name for a screen reader adds the title of the finding and “opens in a new tab”. The link has `noopener noreferrer`, so the website gets no address of the extension, and the id of the rule is after `#`, which browsers do not send. All 110 ids have their place on the live page `/rules` (compared on 25 December 2026).
2. **Links with the same text.** `UNCLEAR_AAA_RULES` and `withRelatedNodes` in `src/report/violations.ts`. The number of elements is the number of links, not of groups. Tried with axe before the change: the same address or a different `#` part gives nothing, a different query gives a finding. The article “Web accessibility” in Wikipedia gives 14 groups, so a long page can have many elements. The new fixture page is `tests/fixtures/links.html`.
3. **Plugin.** The check file is built again and gives the same results; its version is 0.1.1, because Claude Code offers an update only for a new version.
4. **0.2.5** is dated 18 December 2026: the API of addons.mozilla.org says that the version was reviewed and made public on that day.
5. **Checks.** `npm run typecheck` and `npm run build` pass, 402 Vitest tests and 123 browser tests pass. Firefox Developer Edition 163.0: the same results as in Chromium on all 19 fixture pages, and the link opens a new tab.
6. **Website.** The page `/rules` is made again, the changelog and the privacy page are updated. The rule found one place on the home page: two links “GitHub repository” to different folders. One of them now says “plugin folder on GitHub”. All 8 pages at 1280, 375 and 320 pixels: 0 issues, 0 AAA recommendations.

## Not checked
- “Learn more” in the real popup, opened by a click on the icon, in Chrome and in Firefox: a driven browser cannot click the toolbar. In the tests the popup is open as a page in a tab.
- The link with a real screen reader.
