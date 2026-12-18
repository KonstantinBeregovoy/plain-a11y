# TASK-42: Form field border below 3:1

Goal: a review-only own check for text fields whose edge does not stand out from the page. A person needs to see where a field is to know that they can type there. WCAG 1.4.11 (Non-text Contrast, AA) asks for a contrast of at least 3:1 for what identifies a control. axe-core 4.14.1 has no rule for non-text contrast: no rule carries the tag `wcag1411`, and `color-contrast` measures only text. Part of release 0.2.6 (`docs/ROADMAP.md`).

## What the check looks at
- **Fields:** text inputs (`text`, `search`, `email`, `url`, `tel`, `password`, `number`), text areas and `select`. A `select` is a field a person must find in the same way, so it is included. Disabled fields are left out (1.4.11 does not cover inactive controls). Fields that are not visible on screen are left out: hidden ones (axe leaves them out already), fully transparent ones (`opacity: 0`) and ones smaller than 4 px on a side (a field hidden for screen readers only, often the real `select` behind a custom one).
- **The surroundings:** the effective background around the field: the backgrounds of its parent and the parent's parents, mixed until one is opaque, white when none is. The same reading as the caret contrast check (`backgroundBehind`).
- **The field passes** when one of these stands out by at least 3:1 from the surroundings:
  - its own background (a filled field);
  - one side of its border that is drawn (style not `none` or `hidden`, width above 0). One side is enough, so a field with only a bottom line (an underline field) passes when that line has 3:1;
  - its outline, when the page draws one while the field has no focus;
  - a box shadow without blur that draws a line: a ring (`0 0 0 1px`), an inset ring, or a line moved to one side (`0 1px 0 0`). Designs often draw the border this way. A shadow with blur is a soft shadow, not an edge, and is not counted.
- A color with transparency is mixed with what is under it: the field background with the surroundings; a border and an inset shadow with the field background; an outline and an outer shadow with the surroundings.
- Colors in any format the browser can return (`oklch()`, `color-mix()`, `lab()` and so on) are read as for the caret checks: through a 1×1 canvas that never enters the page.

## What it cannot find, and what it says then
- **Cannot tell** (goes to the review too, with its own message): the surroundings have a background image or a gradient, or a color that cannot be read; or nothing passes and the field has a background image of its own (often the arrow of a `select`), a border image, a color that cannot be read or a box shadow that cannot be read.
- **Not seen:** a field drawn by a script on a canvas; a custom field built from a `div`; a field whose edge is an image or a pseudo-element (`::before`, `::after`) or a separate element; an element placed over the field with `position`. The styles of focus and hover are not read: the check sees the field at rest, as a person sees it before they reach it.
- `inset`, `outset`, `groove` and `ridge` borders are measured by their base color, although the browser draws shades of it.
- A label or other text that shows where a field is does not count: 1.4.11 asks about the field itself. The check cannot see whether the field is clear from the layout, so every finding is for a person to look at.

## Steps
1. `src/content/fieldBorder.ts`: pure helpers. Read a computed `box-shadow` into shadows; decide from the field's computed style and the surroundings: `true` (stands out), `false` (below 3:1), `undefined` (cannot tell). Reuse `readColor`, `flatten`, `contrastRatio` and `backgroundBehind` from `caret.ts`.
2. `src/content/ownRules.ts`: the check `plain-field-edge` and the rule `plain-field-border-contrast` at the end of the arrays, review-only, tags `plain-a11y`, `wcag21aa`, `wcag1411`, link to Understanding Non-text Contrast. The id at the end of `OWN_RULE_IDS`, TASK-42 in the comment.
3. Dictionary entry `plain-field-border-contrast`, role design, at the end of the own entries. The dictionary test lists the new design entry.
4. Fixture `tests/fixtures/field-border.html`: bad and good fields (below). Unit tests in `tests/fieldBorder.test.ts`, browser tests in `tests/e2e/fieldBorder.spec.ts`.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass; the permissions are still `activeTab`, `scripting`, `storage`.
- On `field-border.html` in Chromium with the built extension: no issue from this check; under the manual review `plain-field-border-contrast` with exactly the bad fields and the fields over a gradient. Bad: a light gray border on white, no border and the same background, an underline field with a pale line, a pale `oklch()` border, a dark field with a dark border on a dark page, a `select` without a border on white. Good: a dark border, a filled background that stands out, an underline field with a dark line, a dark `oklch()` border, a box-shadow ring, a light field with a light border on a dark page, a disabled field, a field hidden for screen readers only, the browser's default field.
- `basic.html`, `clean.html` and the other existing fixtures give no new `plain-field-border-contrast` item where their fields have clear borders.
- Breaking the rule on purpose makes a test fail.

## Do not
Put a finding into the issues. Move focus, hover or change the page. Read style sheets. Add a permission or a dependency. Edit `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/*`, `store/*` or `package.json` (the lead integrates them).

## Known limits
- The surroundings are read from the parents in the page structure. A field placed elsewhere with `position`, or a parent painted by another element behind it, is measured against the wrong color. A field at the top of a shadow root is measured against white.
- A page without any background color is taken as white, also when the browser shows it dark (`color-scheme: dark` alone).
- A border thinner than 1 px is measured by its color like a thick one.
- A soft shadow (with blur) is not counted as an edge, also when it is dark enough to see.
