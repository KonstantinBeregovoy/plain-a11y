# TASK-34: Focus indicator removed (plan)

Goal: find interactive elements that get keyboard focus while nothing visible changes, because the page removed the focus outline and put nothing in its place. A keyboard user then does not know where they are on the page.

Status: a plan, written on 8 December 2026. Decided by the owner on 8 December 2026, after a review of checks in other tools (ideas only), as “plan first”. No code in this task: the owner chooses an option and answers the questions at the end first.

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

## Owner's answers (13 December 2026)
- Question 1: option **A** (read the page's style sheets, never move focus). Planned for release 0.2.5 (`docs/ROADMAP.md`). Another tool that does the same reads `outline: none` or `outline: 0` in rules for `:focus` or `:focus-visible`, in rules without a focus state that reach something Tab lands on, and in `style` attributes; clears a rule that draws a replacement itself, or when a later rule gives the same elements a visible indicator; never counts `:focus:not(:focus-visible)`; and sends everything to review, because sheets from other addresses cannot be read and an indicator can be drawn in ways a scan does not follow (`:focus-within` on a parent). Ideas only.
- Question 2 does not apply to option A. Questions 3 to 5 are still open: answer them at the start of the task.

## Questions for the owner
1. Which option: A, B, C, D or F?
2. If B, C or D: is it acceptable that a check moves focus on the page and may open menus or run the page's handlers? Until now our checks never change the page.
3. Should elements inside open shadow roots and in same-origin frames be included from the start, or later?
4. Is the experiment on real pages a separate small task before the code, with its results written here?
5. Is Firefox support of `focusVisible` a condition for the stage, or may Firefox do without the option at first (then programmatic focus may not show the `:focus-visible` style there)?
