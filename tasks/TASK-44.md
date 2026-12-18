# TASK-44: Copy one finding as a ticket

Goal: a person hands one problem to the right colleague without editing the whole report: one button copies a ready ticket text for that finding. Part of release 0.2.6, “the result outside the popup” (`docs/ROADMAP.md`).

## What exists now
- Each finding in the popup (issues, “Needs manual review”, AAA recommendations) has a title, who is affected, how to fix, the number of elements, the rule id and a “Show on page” button (`src/popup/IssueGroups.tsx`). Its accessible name is “Show on page: <title>”.
- “Copy report” copies the whole result; the outcome is announced in the `role="status"` area.
- TASK-43 keeps the WCAG success criteria and the axe help link (`helpUrl`) of each rule with the result.

## Ticket format (decided here)
Markdown, in this order:

```
# <title>

- Page: <scheme, host and path>
- Found as: <severity> issue | Needs manual review | AAA recommendation (optional)
- Role: <Design, Content or Code>
- WCAG: <criteria, or “no success criterion (best practice)”>
- Rule: `<rule id>`, <helpUrl>

## What is wrong
<title>.

## Who is affected
<text>

## How to fix
<text>

## Elements: <number>
- `<selector>`
- … and N more.

Found by the automated check of Plain A11y. It covers only part of the accessibility requirements.
```

- A manual-review finding says “If confirmed, how to fix”, as the Markdown report does.
- A line or a section with no text (a rule outside the dictionary, an old kept result without WCAG data) is left out.
- At most 10 selectors, then “… and N more.” A path through shadow roots is joined with ` >>> `. No selectors (elements inside a frame): one line says why.
- A selector goes into a code span with enough backticks, so a backtick inside it cannot break the text.

## Steps
1. `src/report/toTicket.ts`: `toTicket(item, list, url)`. Unit tests.
2. A “Copy as ticket” button next to “Show on page” for every finding in the three lists. Accessible name “Copy as ticket: <title>”, the same pattern as “Show on page”, so the visible text starts the name.
3. The result is announced in the `role="status"` area: “Ticket copied to the clipboard.” or “Could not copy the ticket.”
4. Popup tests (axe on the states with the new buttons, the copied text) and browser tests with the built extension.

## Acceptance criteria
- Each finding in the three lists has the button; it copies only that finding, with the parts above.
- The page address keeps only scheme, host and path.
- The button is reachable with the keyboard, at least 24x24 px, with visible focus; the popup passes the axe tests.
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass.

## Do not
Add a permission or a dependency. Send anything anywhere. Add buttons to the list of fixed problems (they are fixed). Change the Markdown report.

## Known limits
- A rule that is both an issue and a manual-review case has two buttons with the same name, as “Show on page” has now; the section heading tells them apart.
- Results kept by version 0.2.5 or older have no WCAG line and no link.
- “Lost focus” (`plain-focus-lost`) is not an axe rule and has no WCAG tags or link, so its ticket has no WCAG line.

## Results (18 December 2026)
1. Done as in the steps. `src/report/toTicket.ts` (`toTicket`, `codeSpan`, `TICKET_SELECTOR_LIMIT = 10`). The button is in `src/popup/IssueGroups.tsx` (`RoleGroupList`, so the three lists get it), next to “Show on page” in a wrapping row; `App.tsx` passes the list (`issues`, `review`, `aaa`) and the page address. The fixed list has no button.
2. Added during the work: a manual-review finding says “If confirmed, how to fix”, as the Markdown report does; a finding with no selectors says why.
3. Tests: `tests/toTicket.test.ts` (9: the whole text for an issue, the three lists, severity, best practice, what is left out, the cap, no selectors, a backtick in a selector) and four in `tests/popup.a11y.test.tsx` (a button with the name “Copy as ticket: <title>” for every finding in the three lists and axe on that state, the copied text and the announcement, the list of a review and an AAA finding, a refused clipboard). Browser tests in `tests/e2e/export.spec.ts`: Enter on the button copies the ticket of that finding only (the clipboard is read back by a page of the local server, because an extension page may not read it); every finding has the button, at least 24 by 24 px, reached with Tab from “Show on page”, with the 3 px focus outline; axe on the popup with a result in light and dark. Totals for both stages: 319 Vitest tests and 71 browser tests pass; `typecheck`, `build`, `build:firefox` pass.
4. Mutations (source changed, tests run, file restored): no cap on selectors (1 test fails), a one-backtick code span (2), the query kept in the page address (2), a review finding copied as an issue (1 Vitest test; 1 browser test with the issue list copied as review).
5. Firefox Developer Edition 163.0 (same setup as TASK-43): Enter on “Copy as ticket: Image has no text description” announces “Ticket copied to the clipboard.”; the text starts with the title, has the page without the query, “Critical issue”, “WCAG: 1.1.1” and the axe link, and reads back the same from the clipboard.

## Questions for the owner
1. A rule that is both an issue and a manual-review case gets two buttons with the same name, as “Show on page” has now. Add the list to the name, for example “Copy as ticket: <title> (needs manual review)”, for both buttons?
2. At most 10 selectors in a ticket. Another number?
3. The ticket is Markdown, like the report. Some trackers use their own markup. Is Markdown enough?
4. “Lost focus” (`plain-focus-lost`) has no WCAG line and no link, because it is not an axe rule. Give it WCAG 2.4.3 (Focus Order) and a W3C link, as our other own checks have?
