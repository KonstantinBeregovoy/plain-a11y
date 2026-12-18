# TASK-42: Form field border below 3:1

Goal: a review-only own check for form fields whose edge does not stand out from the page. A person needs to see where a field is to know that they can type there. WCAG 1.4.11 (Non-text Contrast, AA) asks for a contrast of at least 3:1 for what identifies a control. axe-core 4.14.1 has no rule for non-text contrast: no rule carries the tag `wcag1411` (checked with `axe.getRules()`), and `color-contrast` measures only text. Part of release 0.2.6 (`docs/ROADMAP.md`).

## What the check looks at
- **Fields:** text inputs (`text`, `search`, `email`, `url`, `tel`, `password`, `number`), text areas and `select`. A `select` is a field a person must find in the same way, so it is included. Left out: disabled fields (1.4.11 does not cover inactive controls); read-only fields (not for typing, and pages often show them as plain text); fields that are not visible on screen: hidden ones (axe leaves them out already), fully transparent ones (`opacity: 0`) and ones smaller than 4 px on a side (a field hidden for screen readers only, often the real `select` behind a custom one).
- **The surroundings:** the effective background around an element: the backgrounds of its parent and the parent's parents, mixed until one is opaque, white when none is. The same reading as the caret contrast check (`backgroundBehind`). The parent of an element at the top of a shadow root is its host.
- **What can draw the edge:** pages often draw it on a wrapper instead of the field: a search bar with a border and a button in it, an underline in `::before`, a box placed over the field. So the check measures the field and then each wrapper around it, up to five, while the wrapper is at most 16 px higher than the field and holds no label of the field (a wrapper with the label in it is a group on the page, not the edge of the field). It may be wider, for an icon or a button in the same bar. On each wrapper it reads the wrapper itself, its `::before` and `::after`, and positioned elements in it that lie over the whole field. A pseudo-element or element that is not drawn (`display: none`, `visibility: hidden`, `opacity: 0`, or squeezed to nothing with `transform`, as a focus line that grows only on focus) does not count.
- **The field passes** when, on the field or one of its wrappers, one of these stands out by at least 3:1 from the surroundings of that element:
  - its background color (a filled field);
  - one side of its border that is drawn (style not `none` or `hidden`, width above 0). One side is enough, so an underline field passes when the line has 3:1;
  - its outline, when the page draws one at the moment of the check (the browser's own focus ring, `outline-style: auto`, is not counted);
  - a box shadow without blur that draws a line: a ring (`0 0 0 1px`), an inset ring, or a line moved to one side (`0 1px 0 0`). A shadow with blur is a soft shadow, not an edge, and is not counted.
- A color with transparency is mixed with what is under it: the background with the surroundings; a border and an inset shadow with the background of the element; an outline and an outer shadow with the surroundings.
- Colors in any format the browser can return (`oklch()`, `color-mix()`, `lab()` and so on) are read as for the caret checks: through a 1×1 canvas that never enters the page.

## What it cannot find, and what it says then
- **Cannot tell** (goes to the same review item, with its own message): the surroundings have a background image or a gradient, or a color that cannot be read; or nothing passes and part of the edge cannot be read (a border image, a color in a format the browser cannot draw, a box shadow that cannot be read).
- **Not seen:** a field drawn by a script on a canvas; a custom field built from a `div`; an edge drawn by an image (a background image is not read: on a field it is mostly an icon, such as the arrow of a `select`); an edge drawn by an element that is not a wrapper of the field or positioned over it.
- `inset`, `outset`, `groove` and `ridge` borders are measured by their base color, although the browser draws shades of it.
- A label or other text that shows where a field is does not count: 1.4.11 asks about the field itself. The check cannot see whether the field is clear from the layout, so every finding is for a person to look at.

## Steps
1. `src/content/fieldBorder.ts`: pure helpers. Read a computed `box-shadow` into shadows; decide from the computed style of one element and its surroundings: `true` (stands out), `false` (below 3:1), `undefined` (cannot tell); decide over the field and its wrappers; tell whether a wrapper fits closely around the field and whether a positioned element lies over it. Reuse `readColor`, `flatten` and `contrastRatio` from `caret.ts`.
2. `src/content/ownRules.ts`: the check `plain-field-edge` and the rule `plain-field-border-contrast` at the end of the arrays, review-only, tags `plain-a11y`, `wcag21aa`, `wcag1411`, link to Understanding Non-text Contrast. The id at the end of `OWN_RULE_IDS`, TASK-42 in the comment. The browser side (which fields, the wrappers, the computed styles) at the end of the file, reusing `backgroundLayers`, `canvasColor` and `backgroundBehind`.
3. Dictionary entry `plain-field-border-contrast`, role design, at the end of the own entries. The dictionary test lists the new design entry.
4. Fixture `tests/fixtures/field-border.html`: bad and good fields (below). Unit tests in `tests/fieldBorder.test.ts`, browser tests in `tests/e2e/fieldBorder.spec.ts`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `field-border.html` in Chromium with the built extension: no issues; under the manual review `plain-field-border-contrast` with exactly the bad fields and the field over a gradient. Bad: a light gray border on white, no border and the page background, an underline field with a pale line, a pale `oklch()` border, a text area with a pale border, a `select` without a border on white, a dark field with a dark border on a dark page, a pale underline drawn by the wrapper (the dark focus line in `::after` is squeezed to nothing), a white field without a border on a light gray card that holds its label, a field in a shadow root on its dark host. Good: a dark border, a dark underline, a dark `oklch()` border, a box-shadow ring, the browser's default field, a white field on a dark gray band, a light border on a dark page, a search bar whose border draws the edge, a dark underline drawn by the wrapper, a box placed over the field, a white bar on a blue band. Not checked: a read-only field, a disabled field, a field hidden for screen readers only, a checkbox.
- The other fixtures give no `plain-field-border-contrast` item.
- Breaking the rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Move focus, hover or change the page. Read style sheets. Add a permission or a dependency. Edit `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/*`, `store/*` or `package.json` (the lead integrates them).

## Known limits
- The surroundings are read from the parents in the page structure. A field placed elsewhere with `position`, or a parent painted by another element behind it, is measured against the wrong color. Inside a shadow root the parents stop at the top of that shadow root, as for the caret check.
- A page without any background color is taken as white, also when the browser shows it dark (`color-scheme: dark` alone).
- The field is measured as it is at the moment of the check. A field that has focus then (a search field that the page focuses on load) is measured with its focus style.
- A wrapper with padding more than 16 px higher than the field is not taken as its frame, so an edge drawn there is not seen (for example the filled multi-line text field of Material UI). A wrapper that fits closely but is a part of the page without a label element in it (a header bar with only a search field) is taken as a frame, and its border can make the field pass.
- A border thinner than 1 px is measured by its color like a thick one.
- A soft shadow (with blur) is not counted as an edge, also when it is dark enough to see.
- Each wrapper costs a few computed styles; a page with hundreds of fields takes longer to check.

## Results
1. Done as in the steps. Rule `plain-field-border-contrast` with the check `plain-field-edge`; the extension now has 12 own checks.
2. Changed during the work, after the first measurement on real pages (below): the first version read only the field itself. It found 108 of 108 fields on the Material UI page and the search field of gov.uk (a white field in a white bar of the same height on a blue band), because these pages draw the edge on a wrapper. So the wrappers close around the field are measured too, with their `::before`, `::after` and positioned elements over the field. Read-only fields are left out (Bootstrap shows them as plain text). The field's own background image is no longer read: it made `select` fields with an arrow icon “cannot tell”.
3. Tests: 300 Vitest tests pass (277 before; 23 new in `tests/fieldBorder.test.ts`). 67 browser tests pass (`npm run test:e2e`; 3 new in `tests/e2e/fieldBorder.spec.ts`). `typecheck`, `build` and `build:firefox` pass; both manifests have `activeTab`, `scripting`, `storage` and no host permissions. On the fixture axe also puts `color-contrast` into the review for the field over the gradient and the field under the box placed over it: it cannot tell the text contrast there either.
4. Mutations (source changed, tests run, file restored): the limit 2.9 instead of 3 fails 1 Vitest test; `reviewOnFail: false` fails 1 browser test and 2 Vitest tests; no frames, no stop at a wrapper with the label, a squeezed `::after` counted, read-only fields counted, no host of a shadow root, box shadows ignored, and no size limit each fail 1 browser test.
5. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): on `field-border.html` the same 11 targets as in Chromium, no issues; `basic.html`, `clean.html`, `caret.html`, `forms.html`, `focus.html` and `review.html` as in Chromium, with no `plain-field-border-contrast` item.
6. Not done here: `CHANGELOG.md`, `README.md`, `docs/*`, `store/*` and the version (the lead).

### Measurement on real pages (18 December 2026)
Chromium (Playwright) with the built extension, pages as they were on that day, a throwaway script outside the repository. “Fields” is the number of visible, enabled text fields and selects. Each finding was checked against the computed styles of the field and its wrappers.

| Page | Fields | Found | What was found |
| --- | --- | --- | --- |
| gov.uk | 1 | 0 | – (the first version found the search field, see Results 2) |
| en.wikipedia.org | 1 | 0 | – |
| github.com/login | 2 | 1 | Password: border `#d1d9e0` on white, 1.4:1. The user name field had focus, so it was measured with its focus style |
| getbootstrap.com, form controls | 14 | 10 | Default border `#dee2e6` on white, 1.3:1 |
| mui.com, text field | 108 | 51 | 37 fields, most of them outlined: the border is drawn by a positioned `fieldset` in black at 23 %, about 1.7:1; a few customised demos with pale borders; one over a background image (cannot tell). 3 filled multi-line fields: false alarm, the wrapper with the underline is 33 px higher than the text area (Known limits). 11 text areas of the code editors over dark code. The first version found 108 |
| booking.com | 1 | 0 | – |
| ikea.com/us/en | 1 | 1 | Search: a light gray bar (`#f5f5f5`) on white, 1.1:1 |
| amazon.com | 1 | 1 | Cannot tell: a gradient in the header behind the search bar |
| duckduckgo.com | 1 | 1 | Search: a white box on white with soft shadows only |
| google.com | 1 | 1 | Search: a white box with a `#dadce0` border and a soft shadow, 1.4:1; it had focus on load |
| stripe.com | 1 | 1 | Newsletter: border `rgba(212, 222, 233, 0.75)` on a near-white page |
| tailwindcss.com | 1 | 0 | – |
| bbc.com/news, developer.mozilla.org | 0 | 0 | No visible fields on the home page |

Apart from the 3 filled Material UI text areas, every finding is a field whose edge really is below 3:1. Many design systems use pale borders like these on purpose, so the dictionary text says what to check and how to fix it without calling it a definite failure.

## Questions for the owner
1. Read-only fields are left out. They are not for typing, and pages often show them as plain text; but a person can still focus them. Is that fine?
2. `select` is included. A `select` styled with an arrow icon and no border is found like a text field. Is that fine?
3. One side is enough: an underline field passes when its line has 3:1. A field with only a dark left accent line passes the same way. Is that fine?
4. Wrappers count as the edge of the field when they are at most 16 px higher and hold no label of the field (Known limits has the cases this misses or lets pass). Is that rule fine, or should the check read the field alone and accept more findings on pages like Material UI?
5. The rule has the tags `wcag21aa` and `wcag1411` as asked. The caret contrast rules of TASK-28, also about 1.4.11, have `wcag2aa`. Should they be the same?
