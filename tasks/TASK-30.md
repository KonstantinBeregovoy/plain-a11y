# TASK-30: Compare two checks (plan)

Goal: after fixing something and checking again, a person sees what was fixed, what is still there and what appeared, instead of reading the whole list again.

Status: a plan, written on 1 December 2026. The owner answered the questions on 1 December 2026 (see “Owner's decisions”). It is the second item of “Next” in `docs/ROADMAP.md`; the first item (`tasks/TASK-29.md`) is postponed by the owner.

## What exists now
- After a check, the service worker keeps the result of the tab in `storage.session` (`src/background/lastResult.ts`): the address, the time and the three lists (issues, manual review, AAA). A new check replaces it.
- Each row of a list is a rule (`ViolationItem`): its id, the number of elements and the selectors of the elements that can be highlighted.
- The kept result is dropped when the tab loads another page, **also on a reload**, a `pushState` or a change of the `#fragment`, and when the tab is closed (`src/background/index.ts`, `startsNewPage`).

The last point is the main problem: the usual way to see a fix is to reload the page and check again, and the reload drops the result we would compare with. Only a fix made without a reload (in the developer tools, or a site that updates itself) would keep it.

## What to compare
- **By rule:** a rule that was there and is gone is fixed; a rule that is new appeared; for a rule in both, the number of elements went up or down. Reliable, because rule ids do not change.
- **By element:** the same rule and the same selector. More exact, but axe builds selectors from the page (for example `:nth-child(3)`), so when the page changes an element can get another selector and show up as one fixed and one new. Needs a test on real pages before we promise it.

Suggestion: compare by rule and show element numbers; mark single elements as new only where the selector is the same in both checks, and say in the text that a changed page can move elements.

## Which check is “the previous one”: options

| Option | How it works | For | Against |
| --- | --- | --- | --- |
| **A. Automatic** (suggested) | The extension keeps the previous check of the tab for the same address, also across a reload. A new check is compared with it. | Nothing to press; works with the usual reload. | Needs a second kept result and a change to the rule that drops it on a reload; the rule for “same address” must be decided (question 2). |
| B. A button “Remember this check” | The person marks a check as the starting point; the next checks are compared with it until it is cleared. | Exact control; the starting point does not move. | One more button and one more state to explain. |
| C. Only without a reload | Compare with the kept result as it is now. | No change to storage. | Does not work for the usual reload, so it is little use. |

## What else changes
- **The popup:** a short line at the top, for example “Since the check at 14:05: 3 fixed, 1 new, 5 still there”, and a mark “New” on the rows that appeared. Whether to also list the fixed problems is question 3.
- **The Markdown report:** whether it includes the comparison is question 4.
- **The kept result:** a second result per tab in `storage.session` (browser memory). The privacy texts in both repositories need a sentence about it; the permissions stay `activeTab`, `scripting`, `storage`.
- **The icon** keeps counting the current check only.
- **The check of a part of the page** (`tasks/TASK-29.md`, later): only checks of the same scope may be compared. Until then every check is of the whole page.

## Owner's decisions (1 December 2026)
1. The previous check is chosen automatically (option A): the last check of the same address in this tab, also across a reload.
2. The same address: the part after `#` is ignored; the query (`?…`) counts.
3. The popup shows the line with the numbers, the “New” marks and a list of what was fixed.
4. The Markdown report includes the comparison.
5. One pull request for the stage, with the release texts.

## Steps
1. A pure function that compares two kept results and returns fixed, new and still-there per group, with unit tests (same rule, a rule gone, a new rule, more or fewer elements, an empty previous check).
2. Keep the previous result as decided (option A or B) and drop it on the same events as now except a reload of the same address; unit tests for the drop rule.
3. The line and the marks in the popup, accessible (the line is text, not only color; the marks have text; keyboard and screen reader as now).
4. The report, if decided.
5. Browser tests: check `basic.html`, fix one problem in the page, reload, check again: the popup says one fixed. Check, load another page, check: no comparison.
6. Release texts in the same pull request: `CHANGELOG.md` (Unreleased), the list “What you get” in `store/listing.md` and `store/firefox.md`, the privacy texts, and the website (privacy page; the home page if it lists the features).

## Acceptance criteria (draft)
- A second check of the same address shows what was fixed, what appeared and what is still there; a check of another address shows no comparison.
- The comparison never says a page is accessible, also when everything was fixed.
- Permissions are still `activeTab`, `scripting`, `storage`; nothing is written to disk or sent.
- The popup passes the existing accessibility tests and the axe audit in light and dark.

## Questions for the owner
All answered, see “Owner's decisions”.
