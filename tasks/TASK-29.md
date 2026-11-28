# TASK-29: Check a selected block of the page (plan, needs the owner's decisions)

Goal: a person can check one part of a page (a form, a card, the header) instead of the whole page, so a designer or a content editor sees only the problems of the part they own.

Status: a plan, written on 28 November 2026. No code until the owner has answered the questions at the end. It is the first item of “Next” in `docs/ROADMAP.md`.

## What axe already gives
- `axe.run(context, options)` takes a context: an element, a selector, or `{ include, exclude }`. Only the elements inside it are checked.
- Rules about the whole page do not run on a part: `bypass` is marked as page-level in axe 4.14 and is skipped unless the whole page is checked, and the rules that look at `html` (`document-title`, `html-has-lang` and others) find nothing inside a block. To measure in the stage: which rules still report on a block, especially `region`, `landmark-*` and `heading-order` (a block that starts with an `h3` is not an error of that block).
- Colour contrast and target size still measure the rendered page, so they stay correct on a part.

## How the person picks the block: options

| Option | How it works | For | Against |
| --- | --- | --- | --- |
| **A. List of page parts** (recommended) | The popup asks the page for its parts: landmarks (header, navigation, main, footer, forms, regions with a name) and sections with a heading. The person chooses one in a list (radio buttons or a select) and presses “Check this part”. | Works with the keyboard and a screen reader; no overlay on someone else's page; no new permission; plain names (“Form: Contact us”). | A part without a landmark or a heading cannot be chosen; the list depends on the page's markup, and a page with bad markup gives a short list. |
| **B. Selected text** | The person selects some text on the page, opens the popup and presses “Check the selected part”. The check takes the element that contains the whole selection. | Any part can be chosen; no overlay; no new permission. | Selecting text is hard for some people and with a keyboard needs caret browsing; the element taken can be larger than meant; not obvious without a hint. |
| C. Pick on the page | “Pick a block”, the popup closes, the page shows a hover outline, a click picks the block, then the person opens the popup again. | Familiar from developer tools. | The popup closes when the page is clicked, so it takes two steps; a hover picker is hard with a keyboard and a screen reader; it changes someone else's page. Not recommended. |
| D. CSS selector field | The person types a selector. | Exact, easy to build. | Our users do not know selectors. Only as a hidden extra, if at all. |
| E. Right-click menu “Check this block” | | Natural. | Needs the `contextMenus` permission, which breaks the three-permission promise. Rejected. |

Recommendation: **A**, and later **B** as a second way if the owner wants it. Both work with `activeTab` and need no new permission.

## What else changes with a part
- **The result says what was checked:** “Checked: Form ‘Contact us’ (part of the page)”, in the popup, in the kept result of the tab and in the copied report.
- **The kept result** (`storage.session`) stores the part, so reopening the popup shows the same scope. The privacy policy then mentions the name of the part; it stays in browser memory only. Both privacy texts need a small change.
- **The icon** counts the elements of that part. The tooltip says that a part was checked.
- **Show on page** works as now.
- **Compare two checks** (the next roadmap item) must compare only checks of the same scope.

## Steps (after the decisions)
1. The content script lists the parts of the page: landmarks and headed sections, with a plain name, a role and a selector (open shadow roots too, as for the highlight). Unit tests on fixture markup.
2. The popup shows the list and a “Check this part” button next to “Check page”, accessible (a group with a legend or a select with a label, keyboard, visible focus, 24×24 px targets).
3. `run-axe` takes an optional part; the content script runs `axe.run({ include: [selector] }, options)`.
4. The scope in the result, the kept result, the report, the icon tooltip; the privacy texts in both repositories.
5. A fixture with a header, a navigation, a form and a footer, each with a known problem; browser tests that each part finds only its own problem, and that the whole page still finds all.

## Acceptance criteria (draft)
- Checking a part finds only the problems inside it; checking the page finds the same as before.
- No page-level rule reports on a part (or the ones that do are listed and explained).
- The popup with the list passes the existing popup accessibility tests and the axe audit in light and dark.
- Permissions are still `activeTab`, `scripting`, `storage`.

## Questions for the owner
1. Option A only, or A and B?
2. If the page has no parts to list (no landmarks, no headings), should the popup say so and offer only the whole page, or also fall back to option B?
3. Should the list also offer the parts that are not visible right now (a closed menu, a hidden dialog)? A simple rule: only visible parts.
4. One pull request for the whole stage, or two (listing and checking the parts; then the scope in the kept result, the report and the privacy texts)?
