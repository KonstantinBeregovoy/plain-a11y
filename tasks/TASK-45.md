# TASK-45: A manual checklist for what an automatic check cannot judge

Goal: after a check, the popup offers a short list of things a person checks by hand on the page: whether the page works with the keyboard as a whole, and whether texts mean the right thing. The person ticks what they have checked. axe-core and our own checks look at one moment of the markup; they cannot tell whether an image description fits, or whether a menu can be left with Escape. Part of release 0.2.6 (`docs/ROADMAP.md`, from the backlog).

## Owner's decisions (18 December 2026)
1. Part of release 0.2.6, in one pull request with the other stages of the release.
2. The ticks are kept in `storage.session`, per tab and page: they stay while the popup is closed and opened again, and are gone when the tab is closed or the browser quits.

## Steps
1. `src/popup/checklist.ts`: the list (`CHECKLIST`), each item with an id, a title, how to check it, a role and the WCAG criteria; keeping the ticks in `storage.session` under one key per tab (`checklist:<tabId>`) together with the address of the page; loading gives the ticks only for the same page (the address without the fragment, as the comparison of TASK-31 does).
2. `src/popup/useChecklist.ts`: the ticks of the checked page of the open tab. The open tab is found with `tabs.query`, which gives its id without the `tabs` permission. Without storage the ticks still work while the popup is open.
3. `src/popup/ManualChecklist.tsx`: a section “Check by hand: N of 9 done” after the result, with a short explanation and one toggle button (`aria-expanded`) that shows and hides the list. Hidden at first, so the result stays short. Each item is a check box with its title as the label, and the explanation linked with `aria-describedby`; the role and the WCAG criteria are under it.
4. `src/background/index.ts`: the ticks of a tab are removed when the tab is closed.
5. Unit tests (`tests/checklist.test.ts`, `tests/popup.a11y.test.tsx`) and browser tests (`tests/e2e/checklist.spec.ts`).

## The list
1. Everything works with the keyboard alone (2.1.1, Code).
2. Keyboard focus moves in reading order and stays visible (2.4.3, 2.4.7, Code).
3. Nothing traps the keyboard (2.1.2, Code).
4. Sticky parts do not cover the focused element (2.4.11, Design).
5. Image descriptions say what the image means here (1.1.1, Content).
6. Headings and link texts make sense on their own (2.4.4, 2.4.6, Content).
7. Forms say what to enter and what went wrong (3.3.1, 3.3.2, 3.3.3, Content).
8. The page works when zoomed in (1.4.4, 1.4.10, Design).
9. Video has captions and audio has a text version (1.2.1, 1.2.2, Content).

The full texts are in `src/popup/checklist.ts`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- Before a check there is no checklist. After a check the section shows “0 of 9 done” and the list is hidden; the toggle keeps keyboard focus.
- Ticks are counted, kept for the page of the tab in `storage.session` (nothing in `storage.local`), shown again when the popup opens, and given back after a reload and a new check of the same page. Another page of the tab and another tab start empty. Closing the tab removes the ticks.
- axe gives 0 violations with the list open, in the light and the dark scheme, in Chromium. The check boxes are at least 24 by 24 pixels and the popup does not scroll sideways at 320 pixels.
- Breaking a part on purpose makes a test fail.

## Do not
Count the ticks as a result of the check. Put them into the report. Keep them after the tab is closed. Add a permission.

## Known limits
- The ticks belong to a tab and a page. Going to another page in the same tab and back starts the list again, because the tab keeps only the ticks of its last page.
- The list is the same for every page. A page without video still has the video item.
- The ticks are not in the copied report.

## Results
1. Done as in the steps.
2. One existing test expected the AAA block to be the last section of the popup. The checklist now comes after it, so the test checks that the AAA block is the last section of the result and the checklist the last section of the popup.
3. Tests: 290 Vitest tests pass on this branch before the other stages of 0.2.6 were merged (new: `tests/checklist.test.ts`, 7 tests in `tests/popup.a11y.test.tsx`). 7 new browser tests in `tests/e2e/checklist.spec.ts` pass.
4. Mutations (changed, tests run, restored): the ticks not removed when the tab is closed fails 1 browser test; saved ticks not shown again fails 1 popup test; ticks given back for any page fails 2 tests.
5. Firefox Developer Edition 163.0, with the release build of 0.2.6 and a script outside the repository (WebDriver BiDi): the popup opened as an extension tab next to `basic.html` shows “Check by hand: 0 of 9 done” and 9 boxes; two ticks give “2 of 9 done” and `checklist:<tab>` in `storage.session` with the page address and the two ids; after a reload of the popup the same two boxes are ticked; after the tab goes to another page the popup starts with “Check page”; after the tab is closed the key is gone. Note: a popup put into a page in an `iframe` has no `storage.session` in Firefox, so it cannot be tested that way; the real popup is not in a frame.

## Questions for the owner
1. The texts of the nine items were written for this stage. Please read them in `src/popup/checklist.ts`; anything can be changed or dropped.
2. Should the ticks go into the copied report (for example as a “Checked by hand” list)? Not done, to keep the report the result of the check.
3. Should the list stay open after it was opened once (saved like the AAA toggle)? Now it is hidden every time the popup opens.
