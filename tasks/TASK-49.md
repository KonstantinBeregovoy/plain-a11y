# TASK-49: What disappears in forced colors (release 0.2.8)

Goal: find a focus sign and a field edge that a person sees on the page now, but that disappear in forced colors: a contrast theme in Windows, or own colors in Firefox. The browser then removes `box-shadow` and gradients and replaces the colors of texts, backgrounds, borders and outlines with system colors. A focus ring drawn only with `box-shadow` is gone. Until now `drawsFocusSign` (`src/content/focusStyle.ts`) counted such a shadow as a good focus sign and `src/content/fieldBorder.ts` as the edge of a field, so the extension said nothing.

Approved by the owner on 27 December 2026: one release, one pull request per repository, every finding in “Needs manual review”.

## No WCAG criterion
No success criterion of WCAG 2.2 is about forced colors. So both rules carry the tag `best-practice` and no criterion, the ticket and the files say so, and “Learn more” and the help link do not point to a page of a criterion. The checklist item says “No WCAG criterion”.

## What the browsers do
Tried before the code on test pages, by comparing pictures with and without focus, in Chromium 156 (`forcedColors: 'active'`) and Firefox 163 (`browser.display.document_color_use` = 2):

| Drawn on focus | In forced colors |
| --- | --- |
| Box shadow, also in a system color | Gone |
| Background color, gradient | Gone |
| Another border color, or the same border in another color | Gone (see “Form controls in Chromium”) |
| Outline with a style and a width, also transparent | Visible |
| New border, another width or style; underline; `url()` background | Visible |
| System color, such as `background-color: Highlight` | Visible |
| Anything with `forced-color-adjust: none` | Visible |
| Transparent outline that is there without focus too | Visible all the time; Firefox does not change it on focus, Chromium recolors it |

**Form controls in Chromium.** On focus Chromium itself recolors the border of `input`, `select` and `textarea`, and sometimes of `button`, in forced colors. Firefox changes nothing. So these elements are found when the page's own sign is gone, and the browser test compares pictures on elements without a border.

## What is found
**`plain-focus-forced-colors`**, role Design: an element a person reaches with Tab, where the page takes the outline away and draws a sign instead (so it is not in `plain-focus-outline-removed`), and nothing of the sign stays in forced colors. Not found when:
- a focus rule draws an outline with a style and a width, also a transparent one;
- a focus rule gives the element a border it does not have without focus (a style, or another width), or an underline;
- the background has `url()`, or a system color;
- a shorthand with `var()` may hold one of these: `outline`, `border`, `background`, `text-decoration`. `box-shadow`, `background-color` and `border-color` with `var()` are found: they are gone whatever the variable holds;
- a rule inside `@media (forced-colors: active)` does one of these;
- the outline is taken away only outside forced colors (`@media (forced-colors: none)`);
- the element has `forced-color-adjust: none`, also from a rule for focus or for forced colors.

A transparent outline written without a focus state does not count as a sign: it is there all the time.

**`plain-field-forced-colors`**, role Design: a field of the kind that `plain-field-border-contrast` checks (TASK-42: the same wrappers, no disabled and read-only fields), whose edge stands out now, while neither the field nor a wrapper has a border or an outline of any color. The two exceptions for `@media (forced-colors: active)` and `forced-color-adjust: none` are the same. A field whose edge is weak or cannot be told stays in `plain-field-border-contrast`.

No element is in both focus rules, and no field in both field rules.

## Steps
1. `src/content/forcedColors.ts`: pure helpers on declared values. `src/content/cssValues.ts`: the value helpers that `focusStyle.ts` had and both files need.
2. `src/content/focusStyle.ts`: one walk through the style sheets collects two answers, what applies now and what applies in forced colors. A media query that asks about forced colors is asked again as if they were on.
3. `src/content/ownRules.ts`: the two rules. `src/dictionary/dictionary.ts`: their texts.
4. The tenth item of “Check by hand”: turn forced colors on in Chrome DevTools and look at focus, the selected tab, switches and icons. There is no automatic check for SVG icons and selected states: it would give many false alarms.
5. Fixture `tests/fixtures/forced-colors.html`, unit tests, browser tests.
6. Release 0.2.8: version, changelog, store texts, documents, the check file of the plugin, the website.

## Do not
Change what the older rules find. Give the rules a WCAG criterion. Move focus or change the page. Add a permission or a dependency.

## Known limits
- The cascade is not worked out, as in TASK-34: one matching focus rule with an outline clears the element, also when another rule wins over it. Fewer false alarms, some misses.
- An underline on focus counts as a sign also on a link that is underlined already.
- Style sheets from other addresses cannot be read. A fix for forced colors written there is not seen; `plain-focus-styles-unreadable` says that such sheets exist.
- `:host` rules, and forced colors rules that draw the edge of a field with `::before` or `::after`, are not seen.
- When forced colors are on during the check, the computed styles of the fields are already the forced ones: a field without an edge is then in `plain-field-border-contrast`.
- An image that stays can still be hard to see, and SVG icons are not checked. That is for the checklist.

## Results (27 December 2026)
1. Done as in the steps. The extension explains 112 rules, 18 of them its own checks.
2. `focus.html`: the new rule finds `#with-shadow`, `#bordered`, `#bg`, `#utility`, `#nest-sign` and `#shadow-ok` in the shadow root. `field-border.html`: `#ring`, `#filled` and `#hugged`. The older rules find exactly what they found before on both pages.
3. Tests: 416 Vitest tests and 129 browser tests pass. The browser test turns forced colors on and compares pictures: every sign and edge found is visible before and gone after, every exception stays.
4. Firefox Developer Edition 163.0, with the built extension: the same results, with the same elements, as in Chromium on all 20 fixture pages. With own colors on in Firefox, focus on the fixture changes nothing on the 12 elements found outside the shadow root, and something on the 16 others with a sign.
5. Claude Code plugin: the check file is built again, version 0.1.2, the same results on all 20 pages.
6. Mutations (the source changed in a copy, tests run): eight changes, each now fails at least one test. The first run missed one, `forced-color-adjust: none` read from the element itself; the fixture got a case for it.

### Measurement on real pages (27 December 2026)
Chromium 156, a throwaway script outside the repository. The first twelve are the pages of TASK-34; two pages with many fields were added. “Tab” is the number of visible elements reached with Tab.

| Page | Tab | Focus found | Fields found |
| --- | --- | --- | --- |
| gov.uk | 88 | 0 | 0 |
| developer.mozilla.org | 83 | 0 | 0 |
| github.com | 165 | 0 | 0 |
| getbootstrap.com | 45 | 0 | 0 |
| tailwindcss.com | 87 | 0 | 0 |
| bbc.com/news | 182 | 1 | 0 |
| wordpress.org | 82 | 0 | 0 |
| ikea.com/us/en | 358 | 0 | 0 |
| stripe.com (some sheets cannot be read) | 205 | 0 | 0 |
| en.wikipedia.org | 312 | 0 | 0 |
| apple.com | 378 | 0 | 0 |
| booking.com (some sheets cannot be read) | 275 | 0 | 0 |
| getbootstrap.com, form controls | 222 | 27 | 0 |
| mui.com, text field | 649 | 1 | 0 |

The found elements were focused with forced colors on (15 of the 27 on the Bootstrap page, and both single ones). On Bootstrap and Material UI nothing changed on any of them. On bbc.com the button has a transparent outline all the time, and focus adds only a background in the color of the page. A check took less than 0.7 seconds on every page.

## Not checked
- A real contrast theme in Windows: the tests use the emulation in Chromium and own colors in Firefox on a Mac.
- The popup opened by a click on the icon, with the tenth item of the checklist: in the tests it is open as a page in a tab.
