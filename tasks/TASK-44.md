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

- A line or a section with no text (a rule outside the dictionary, an old kept result without WCAG data) is left out.
- At most 10 selectors, then “… and N more.” A path through shadow roots is joined with ` >>> `.
- A selector goes into a code span with enough backticks, so a backtick inside it cannot break the text.

## Steps
1. `src/report/toTicket.ts`: `toTicket(item, section, url)`. Unit tests.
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

## Results
(to be written)

## Questions for the owner
(to be written)
