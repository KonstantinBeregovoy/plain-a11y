# TASK-38: Lost focus: the focused element disappears and focus falls back to the page

Goal: a review-only own check for a moment a snapshot cannot see: a person deletes a row or confirms a dialog from the keyboard, the element with focus is removed or hidden, and focus falls back to `body`. A keyboard user is thrown to the top of the page; a screen reader may say nothing. axe-core checks one moment of the page, so it cannot see this. Part of release 0.2.5 (`docs/ROADMAP.md`).

Decided by the owner on 17 December 2026, after a check of what is possible and a probe on demo apps (both below).

## Probe (17 December 2026)
Chromium 156 (Playwright), a throwaway script outside the repository.

Browser facts on a plain page:
- The focused element removed: `focusout` and `blur` fire at once with no `relatedTarget`, and `document.activeElement` is `body` at once.
- The focused element hidden (`display: none`, `visibility: hidden`), `disabled`, or inside a parent made `inert`: `activeElement` stays until the next rendering, then becomes `body`, with `focusout` and no `relatedTarget`.
- A native `<dialog>` whose trigger row was removed before `close()`: focus has nowhere to return and goes to `body`.
- A row removed inside an open shadow root: `focusout` reaches `document`; a `MutationObserver` on `document` does not see the change.
- A mouse click on a button focuses it; a click on an empty area moves focus to `body` while the element stays.

Demo apps, with a watcher that records `focusout` with no new target and decides after a grace time:

| App | What was done | Result |
| --- | --- | --- |
| TodoMVC (React, Vue, Angular) | “Clear completed” from the keyboard | Lost: the button is hidden when no item is completed |
| TodoMVC (React, Vue, Angular) | × on a row with the mouse | Lost: the row is removed. The × is `display: none` until hover, so a keyboard cannot reach it at all |
| MUI X Data Grid, “Full-featured CRUD” | Delete a row | Kept: the grid moves focus to a cell in 3 to 8 ms |
| Ant Design Table, “Editable Cells” | Delete, then OK in the confirm popup, with the mouse | Lost. The Delete link is an `<a>` without `href`, so a keyboard cannot reach it, and the popup is not marked up as a dialog |

No false findings. react-admin was left out: its demo needs a sign-in. A test page with planted cases gave: bad list 2 of 2, good list 0, late focus move (300 ms) 0, noise (empty area, `blur()`, Tab out, address change) 0.

## Owner's decisions (17 December 2026)
1. `SPEC.md` allows an own check outside `axe.configure`, only for watching the page over time.
2. The watch starts silently at the first “Check page” and lasts until the page is reloaded.
3. Findings are review-only (“Needs manual review”).
4. A loss together with an address change (a route change in a single-page app) is not counted.
5. One id, `plain-focus-lost`, with one general advice.
6. Grace time 1 second: the page may put focus somewhere itself within it.
7. Part of release 0.2.5. Two pull requests: the extension and the website.

The stage was first numbered 37; that number went to Firefox for Android, merged first.

## Steps
1. `src/content/focusWatch.ts`: `watchFocus` listens to `focusin` (remembers the element, its parents across shadow roots and the address) and to `focusout` with no new target. A `MutationObserver` on the document, and on every open shadow root focus has been in, also starts a decision when a change of the page already took the focused element away. The decision waits for the grace time, or is taken at once on the next key or pointer press (the person acts from where focus is now). It counts a loss when focus is on `body`, the element is removed, hidden, disabled or inert, and the address is the same as when the element got focus. Each element counts once.
2. “Show on page” points to the nearest parent that is still on the page and visible (not `body`), with a selector that also crosses open shadow roots. No parent left: no target, and the button is disabled as for other items.
3. `src/content/index.ts`: the watch starts with the content script, which is injected at the first check and stays until the page is reloaded. Each check adds one `plain-focus-lost` item to the review for the losses at the current address, and says since when the page is watched (`focusWatchSince`).
4. Popup: when nothing was lost, a line under the result says since when the page is watched and how to test it (delete or close something, then check again).
5. Dictionary entry `plain-focus-lost`, role Code. The dictionary test allows it outside `axe.getRules()`.
6. Fixture `tests/fixtures/focus-loss.html`: a list that loses focus, one that moves it (next row, previous, heading), one that moves it after 300 ms, a dialog with cancel and confirm, a button that hides itself, a list in a shadow root, a route change, a plain button and an empty area. Unit tests and browser tests.
7. `SPEC.md`, `CHANGELOG.md`, `README.md`, `docs/ROADMAP.md`, `docs/PROJECT_LOG.md`, `docs/FIREFOX.md`, `store/listing.md`, `store/firefox.md`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `focus-loss.html` in Chromium with the built extension: two keyboard deletes in the bad list give one item with 2 losses at the list; a mouse delete and a Tab pressed 100 ms after a loss count; the good list, the late list, a cancelled dialog and the noise give nothing; a confirmed dialog points to its section, a hidden button to its panel, the shadow list to its host and list. Nothing is seen before the first check, and a reload forgets everything.
- The same in Firefox Developer Edition.
- Breaking a rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Move focus or change the page. Count a loss before the first check. Keep anything after a reload. Send anything anywhere. Add a permission or a dependency.

## Known limits
- Only losses after the first check on this page are seen, and a reload forgets them. Before the first check the extension has no script on the page (`activeTab`).
- A page that moves focus later than 1 second, or after the next key press, is reported.
- A loss together with an address change is never reported, also when it is a real loss.
- A mouse click and a key press look the same to the check. A loss after a click counts, because a keyboard user would lose focus the same way.
- Frames and closed shadow roots are not watched.
- Firefox 163 fires no `focusout` when the focused element is removed, and not always when it is hidden; there the check relies on the `MutationObserver`. An element hidden without any change of the page (for example a button shown only on `:hover`) may not be seen in Firefox.
- While an element has focus, each batch of changes on the page costs one visibility check of that element.

## Results
1. Done as in the steps. `src/content/focusWatch.ts` holds the watch and the pure parts (`isFocusLoss`, `elementState`, `ancestry`, `highlightTargetFor`, `survivingContainer`, `focusLossItem`); the content script adds its item to the review of every check.
2. Two things changed during the work. The first version waited the whole grace time even when the person pressed Tab at once, and then focus was on the next element, so the loss was missed; now a key or pointer press decides at once. The first Firefox run found nothing for removed elements (no `focusout` there), so the `MutationObserver` was added. It starts a decision only when the change already took the element away, so the grace time starts at the loss and not at an earlier change of the page; and an element that lost focus to a click is forgotten, so removing it later is not a loss.
3. Tests, after merging `main` with stages 36 and 37: 277 Vitest tests pass (new: `tests/focusWatch.test.ts`, the popup note in `tests/popup.a11y.test.tsx`, the dictionary test allows the id). 64 browser tests pass (`npm run test:e2e`; 12 new in `tests/e2e/focusLoss.spec.ts`). `typecheck`, `build`, `zip` (291.14 kB) and `zip:firefox` (291.23 kB) pass; both manifests have `activeTab`, `scripting`, `storage` and no host permissions.
4. Mutations (source changed, the lost focus browser tests run, file restored): an alive element counted as lost, an address change ignored, a grace time of 0, no decision on a key press, hidden elements not checked, and no surviving parent each fail 1 to 4 tests; a decision started by any change of the page and an element not forgotten after a click each fail 1 test.
5. Firefox Developer Edition 163.0, also after the merge (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): 19 of 19 cases as in Chromium. Without the `MutationObserver` on the document, 2 cases fail (the bad list and the Tab right after a loss).
6. Not done here: the version number and the release date (with release 0.2.5); the website (its own pull request).
