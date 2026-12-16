# TASK-34: Focus indicator removed (plan)

Goal: find interactive elements that get keyboard focus while nothing visible changes, because the page removed the focus outline and put nothing in its place. A keyboard user then does not know where they are on the page.

Status: built on 16 December 2026 as option A, the first check of release 0.2.5. The plan was written on 8 December 2026 (“plan first”, after a review of checks in other tools, ideas only); the owner chose option A on 13 December 2026. The plan and the options are kept below as the record of the decision; the stage itself starts at “The stage”.

## What we want to find
- A link, button, form field, or any element with `tabindex`, that can get keyboard focus, where the page removes the outline (`outline: none`, `outline: 0`, a transparent outline) and gives no other visible sign instead: no box shadow, no border change, no background change, no underline. WCAG 2.4.7 (Focus Visible, level AA).

## Not in scope
- Hiding the ring only for the mouse with `:focus:not(:focus-visible)`, or showing it only with `:focus-visible`. That is correct.
- A weak but visible indicator (thin, pale): that is WCAG 2.4.13 (Focus Appearance, level AAA).
- Elements that cannot be focused.
- Focus hidden behind a sticky header or a cookie banner: that is WCAG 2.4.11 (Focus Not Obscured).

## What exists now
- axe-core 4.14.1 has no rule for a removed focus indicator. Our own checks (`src/content/ownRules.ts`) read only the computed style of an element as it is, and never move focus on the page (`tasks/TASK-28.md`).
- The computed style of an element that is not focused says nothing: its outline is `none` anyway, with or without the page's styles. The style only shows when the element has focus.
- Checked on 8 December 2026 in Chromium 156 (the browser of our browser tests): `element.focus({ focusVisible: true })` reads the `focusVisible` option, and after it `getComputedStyle` gives the styles of `:focus` and `:focus-visible` (a box shadow set for `:focus-visible` was there). The option is in the TypeScript types (`FocusOptions.focusVisible` in `lib.dom.d.ts`). Support in Firefox is not checked yet.

## Options

| Option | How it works | For | Against |
| --- | --- | --- | --- |
| **A. Read the page's style sheets** | Go through `document.styleSheets` (and the sheets of open shadow roots) and find rules for `:focus` or `:focus-visible` that remove the outline. For the elements they match, look for another rule that adds a box shadow, a border, a background or an underline on focus. | No side effects: nothing on the page moves or runs. Fast. | A style sheet from another address (a CDN, a font service) cannot be read: `cssRules` throws an error, and fetching it is a network request, which we do not make. We would have to work out the cascade ourselves (specificity, `@layer`, `@media`, nesting, `!important`), which is easy to get wrong. A page that shows focus with a class set by its script (`.is-focused`) looks like no indicator at all. `* { outline: none }` without `:focus` also removes the ring and must be caught too. |
| **B. Focus each element and compare** | For each focusable element: read the computed style, call `focus({ preventScroll: true, focusVisible: true })`, read the style again (outline, box shadow, border, background, text decoration, also of `::before` and `::after`), then put focus back where it was. | The browser works out the cascade, also for sheets from other addresses and for styles set by script on focus. Closest to what a keyboard user sees. | It changes someone else's page while the person looks at it: focus handlers run, menus and tooltips open, a field may show a validation error on blur, the page may send analytics. Scroll is kept with `preventScroll`, but a page can still scroll itself. Transitions on focus need a wait, or the style is read halfway. Slow on pages with hundreds of links. Breaks our rule of not moving focus on the page. |
| **C. A and B together** | Read the sheets first. Focus only the elements where a sheet removes the outline, or where the sheets cannot be read. | Fewer elements focused, fewer side effects. | Still has all the side effects of B for those elements, and the complexity of A. |
| **D. A separate button “Check focus”** | Option B, but not in “Check page”. A separate button with a short warning: “This moves focus through the page. Menus may open.” The person presses it knowingly. | The usual check stays without side effects; the person decides. Honest about what happens. | One more button and one more result to explain. Still slow on big pages. |
| E. Force the focus state without focusing | Chrome's developer tools protocol can force `:focus` on an element without real focus (`CSS.forcePseudoState`). | No handlers run. | Needs the `debugger` permission, shows a “debugging this browser” bar, does not exist in Firefox. Breaks the three-permissions promise. Rejected. |
| F. Leave it to a person | No check. The manual checklist (backlog) asks the person to press Tab through the page and watch. | No risk, no false alarms. | Nothing automatic for a common problem. |

Suggestion before the decision: **D**, with a short experiment first on five to ten real pages (how many elements, how long it takes, which side effects happen). All results go to “Needs manual review”, as for our other own checks.

## What a finding would look like
- One item per element: “Focus is not visible on this element”, role design, with the selector so that “Show on page” works.
- An element whose style could not be read (a transition still running, an element that moved away) is a review item too, with the text “cannot tell”.

## Owner's answers
- Question 1 (13 December 2026): option **A**, read the page's style sheets and never move focus. Planned for release 0.2.5 (`docs/ROADMAP.md`). Every finding goes to the manual review.
- Question 2 does not apply to option A.
- Question 3 (16 December 2026): open shadow roots from the start; frames later, together with the backlog item “Check the content of iframes”, because the content script runs only in the top document and no check sees frames today.
- Question 4 (16 December 2026): no separate task. The measurement on real pages is the first step of this stage, and its results are written here.
- Question 5 (16 December 2026): does not apply to option A, which never calls `focus()`. The condition for Firefox is the same as for the other own checks: the same findings as in Chromium on the fixture page.

## Questions for the owner (asked on 8 December 2026, all answered above)
1. Which option: A, B, C, D or F?
2. If B, C or D: is it acceptable that a check moves focus on the page and may open menus or run the page's handlers? Until now our checks never change the page.
3. Should elements inside open shadow roots and in same-origin frames be included from the start, or later?
4. Is the experiment on real pages a separate small task before the code, with its results written here?
5. Is Firefox support of `focusVisible` a condition for the stage, or may Firefox do without the option at first (then programmatic focus may not show the `:focus-visible` style there)?

## The stage

Goal: a review-only own check for WCAG 2.4.7 that reads the page's style sheets, as decided above.

### What is found
`plain-focus-outline-removed`, one item per element, role Design, under “Needs manual review”:
- an element a person reaches with Tab (a link, a button, a form field, `summary`, an element with `tabindex` of 0 or more, the root of an editable region; not disabled), in the page or in an open shadow root,
- where a rule takes the outline away: `outline-style: none`, a zero `outline-width`, or a transparent `outline-color` (also `outline: 2px solid transparent`). The rule either has `:focus`, `:focus-visible` or `:focus-within` on the element itself (also in nested rules, in `@layer` and in `@media` or `@supports` that apply), or no focus state at all (`* { outline: none }`, `.outline-none`), or it is the element's `style` attribute,
- and no rule with a focus state draws a sign instead: an outline again, a box shadow, a border, a background or an underline, on the element, on its `::before` or `::after`, or on an element inside it (`.card:focus-visible .title { text-decoration: underline }`). A shorthand written with `var()` (`outline: 2px solid var(--focus-color)`) counts as a sign, because its longhands stay empty in the style sheet.

`plain-focus-styles-unreadable`, one item for the whole page (the `html` element), role Design: style sheets from other addresses could not be read, so their focus styles are not checked. Sheets of web font services (a host that starts with `fonts.`) are not counted: they hold fonts only.

### What is not found, or not counted
- A rule that hides the outline only for the mouse (`:focus:not(:focus-visible)`), and any other negated focus state.
- A focus style that a script sets with a class or an attribute (`.focus-visible` added by a polyfill, `[data-focus-method]`): it looks like no sign.
- The cascade is not worked out (specificity, `@layer` order, `!important`): any sign from a matching focus rule clears the element, also when another rule would win over it. This gives fewer false alarms and some misses.
- Rules inside `@container` (the condition is not worked out) never count as taking the outline away; inside `@scope` and `@starting-style` they are skipped.
- `:host`, `::slotted()`, other pseudo-elements, and focus inside `:has()`, are skipped.
- A sign that is there but weak (thin, pale) is not judged: that is WCAG 2.4.13, level AAA.
- A change of the text color alone is not counted as a sign.
- Frames and closed shadow roots are not reached.

### Steps
1. `src/content/focusStyle.ts`: reading selectors (split a list, resolve nesting, find the focus state and the element it is on), reading values (removed outline, sign), walking the style sheets of a document or a shadow root (`styleSheets` and `adoptedStyleSheets`, `@import`, `@media`, `@supports`, `@layer`, nesting), and the decision for one element.
2. `src/content/ownRules.ts`: the two rules, the style sheets read once per check and per root; `src/content/index.ts` forgets them before every check.
3. Dictionary entries for both rules, role Design.
4. Fixture pages `tests/fixtures/focus.html` (every case above, found and not found, also in a shadow root) and `tests/fixtures/focus-remote.html` with `focus-remote.css` (a sheet from another address: the same test server under `localhost` instead of `127.0.0.1`). The browser test server also serves `.css` files.
5. Unit tests (`tests/focusStyle.test.ts`) and browser tests (`tests/e2e/check.spec.ts`).

### Acceptance criteria
- On `focus.html` exactly these elements are in `plain-focus-outline-removed`, and nothing else from this page is in the issues or the review: `#removed`, `#zero`, `#transparent`, `#global`, `#inline`, `#nested`, `#layered`, `#hover-only`, `#card`, `#media-on`, and `#shadow-removed` inside `#host`.
- On `focus-remote.html` there is one item, `plain-focus-styles-unreadable` on `html`.
- No other fixture page gets a focus item, and a check leaves focus where it was.
- The same results in Firefox.
- The permissions are still `activeTab`, `scripting`, `storage`; no network request is added.
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass.

### Measurement on real pages (16 December 2026)
Chromium 156 (Playwright), home pages as they were on that day, a throwaway script outside the repository. “Checked” is the number of visible elements a person reaches with Tab. To see whether a finding is right, the measuring script (not the extension) then focused each found element with `focusVisible` and compared what is drawn: a visible outline, a box shadow, a border, a background, an underline or the text color, also of `::before`, `::after` and the elements inside.

| Page | Checked | Found | Something visible changes on focus | Sheets that cannot be read |
| --- | --- | --- | --- | --- |
| gov.uk | 88 | 0 | – | 0 |
| developer.mozilla.org | 93 | 0 | – | 0 |
| github.com | 167 | 2 | 0 | 0 |
| getbootstrap.com | 45 | 0 | – | 0 (1 font sheet, not counted) |
| tailwindcss.com | 86 | 0 | – | 0 |
| bbc.com/news | 177 | 0 | – | 0 |
| wordpress.org | 82 | 0 | – | 0 |
| ikea.com/us/en | 314 | 49 | 12 (text color only) | 0 |
| stripe.com | 170 | 0 | – | 41 |
| en.wikipedia.org | 344 | 0 | – | 0 |
| apple.com | 343 | 0 | – | 0 |
| booking.com | 130 | 0 | – | 58 |

What the measurement changed:
1. The first run found 299 elements on apple.com. Its focus rule is `outline: 2px solid var(--sk-focus-color, #0071e3)`: a shorthand with `var()` leaves the longhands empty in the style sheet, so the sign was not seen. Shorthands with `var()` now count as a sign, and the fixture has this case (`#var-ring`).
2. On ikea.com the page takes the outline away from everything (`* { outline: none }`) and a script adds the class `focus-visible`, which only darkens the text (from #484848 to #111111). These 12 are kept as findings: a slight change of the text color is not a focus sign the check counts, and the class comes from a script.
3. Two of twelve sites load all their style sheets from another address; there the check can only say “cannot tell”, once per page.
4. The time to read the sheets and check all elements was below 350 ms on every page.

## Results (16 December 2026)
1. Done as in the steps. Two rules instead of the one in the plan: the review list shows one item per rule with the title from the dictionary, so “cannot tell” needs its own rule and its own text. The extension now explains 104 rules: 90 axe-core defaults, `target-size`, 3 AAA rules and 10 own checks.
2. Tests: 254 Vitest tests (16 new), 49 browser tests (3 new). Mutations, source changed and restored: without the sign properties `#with-shadow` and `#bordered` are found and the browser test fails; without nested rules `#nested` is missed and it fails.
3. Firefox Developer Edition 163.0b4 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): `focus.html` gives the same eleven elements as Chromium, `focus-remote.html` the same single item (a content script in Firefox cannot read a sheet from another address either), `basic.html`, `clean.html`, `forms.html` as in Chromium.
4. Not resolved: on `caret.html` Firefox also puts `#note` and `#blink` into `plain-caret-hidden` (Chromium does not). This is the same on the code of `main` before this stage and in every run, so it does not come from this check; both fields animate the cursor color to transparent. It needs its own look.

## Questions (16 December 2026)
1. Sheets from hosts that start with `fonts.` are not counted as unreadable, so that the many pages with web fonts do not get a “cannot tell” item. Other font services (for example `use.typekit.net`) are counted. Is that rule fine?
2. A focus rule whose shorthand uses `var()` is counted as a sign without knowing the value. Fewer false alarms, a rare miss when the variable is `none`. Is that fine?
