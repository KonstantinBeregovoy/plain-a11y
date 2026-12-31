# Changelog

All notable changes to the extension, newest first. The website has its own repository and history, and a short version of this list for users at https://a11y-ext.bereg.dev/changelog.

How it is kept: each version has a heading `## <version> - <date>`, with the date as `YYYY-MM-DD`. The date is the day the version first appeared in a store (the Chrome Web Store or addons.mozilla.org), not the day of the commit. A version that is still under review has no date yet and says “under review”; the date is filled in when the first store approves it. Changes are grouped under Added, Changed, Fixed, Privacy and Internal, and a stage's task file is named where there is one. Changes merged into `main` but not yet in a store are listed under “Unreleased” until the next version.

## 0.2.9 - under review

### Added
- A check for email and telephone fields that do not tell the browser what they ask for: `type="email"` or `type="tel"` without `autocomplete`, or with `on` or `off`. The browser may then not fill them in. The field type is the sign, so it works in any language. It goes to “Needs manual review”, because a field for someone else’s email needs nothing (`tasks/TASK-50.md`).
- A check for fields that share a label: a `<label>` names only one control, so a second field inside it can have no name, and axe says nothing about it. It goes to “Needs manual review” (`tasks/TASK-50.md`).

### Privacy
- No change: the same three permissions, nothing is sent anywhere.

### Internal
- The Claude Code plugin has the same checks, version 0.1.3.

## 0.2.8 - 2026-12-30

### Added
- A check for keyboard focus that disappears in a contrast theme of Windows or with own colors in Firefox (forced colors). There the browser removes shadows and gradients and replaces colors, so a focus ring drawn only with `box-shadow`, a background or a border color is gone. An outline that is transparent on focus is enough to fix it. Rules inside `@media (forced-colors: active)` and `forced-color-adjust: none` are taken into account. It goes to “Needs manual review” (`tasks/TASK-49.md`).
- A check for form fields whose edge disappears there: a text field, text area or select that is visible only through its background or a shadow, without a border or an outline on the field or close around it. It goes to “Needs manual review” (`tasks/TASK-49.md`).
- “Check by hand” has a tenth item: turn forced colors on in Chrome DevTools and see whether focus, the selected tab, switches and icons are still visible (`tasks/TASK-49.md`).

No WCAG criterion is about forced colors, and the extension says so.

### Privacy
- No change: the same three permissions, nothing is sent anywhere. The new checks read the style sheets the page already has.

### Internal
- The browser tests turn forced colors on and compare pictures, to prove that what is found really disappears and the exceptions stay.
- The Claude Code plugin has the same checks, version 0.1.2.

## 0.2.7 - 2026-12-27

### Added
- “Learn more” on every finding: a link that opens the rule on the website, https://a11y-ext.bereg.dev/rules, in a new tab. It is an ordinary link: nothing is loaded until you press it (`tasks/TASK-48.md`).
- Links with the same text that go to different addresses, such as several “Read more” links, are now shown under “AAA recommendations” (WCAG 2.4.9). The rule (`identical-links-same-purpose`) was switched on before, but axe only marks what it finds as unclear, and the unclear results of AAA rules were dropped. “Show on page” outlines every such link (`tasks/TASK-48.md`).
- A Claude Code plugin in `plugin/plain-a11y` with the skill `check-accessibility`: Claude runs the checks of the extension on a page of the project under development in headless Chromium (from the project's own Playwright), fixes what is found in the code and checks again. The checks are built into one readable file from the same sources; on every test page it finds the same rules as the extension. The plugin is not part of the extension package (`tasks/TASK-46.md`).

### Changed
- Twelve rule texts are corrected. The advice about text contrast now names the numbers to reach and fits light text on a dark background too. An image description that repeats the text next to it should be left empty, not deleted. The advice about embedded frames says what really works: open the framed page and check it there. The others are clearer or more exact (the list is in `tasks/TASK-48.md`).

### Privacy
- The extension still sends nothing and makes no requests, with the same three permissions. “Learn more” opens the website only when you press it. The privacy policy says what the website can and cannot see then.

### Internal
- `npm run site-rules` writes every rule of the dictionary, with its role, WCAG criteria and part of the result, for the page https://a11y-ext.bereg.dev/rules of the website (`tasks/TASK-47.md`).

## 0.2.6 - 2026-12-21

### Added
- A check for password and one-time code fields that do not allow pasting: an `onpaste` attribute on the field, or on its form or any element around it, that cancels pasting (`return false`, `preventDefault()`). People who use a password manager or copy a code from a message then have to type it (WCAG 3.3.8). It goes to “Needs manual review”. A paste blocker added by a script cannot be seen (`tasks/TASK-39.md`).
- A check for an error message that is not connected to its field: a field marked as invalid (`aria-invalid="true"`) with no visible text linked to it by `aria-describedby` or `aria-errormessage`. Screen reader users then hear that the entry is wrong, but not why (WCAG 3.3.1). It goes to “Needs manual review” (`tasks/TASK-40.md`).
- A check for endless motion that ignores the reduced motion setting: an element with a CSS animation that repeats without end and moves something, on a page whose style sheets have no rule for `prefers-reduced-motion`. It is an AAA recommendation (WCAG 2.3.3), so it is shown in the “AAA recommendations” block. When style sheets from other addresses cannot be read, the block says that the check could not tell (`tasks/TASK-41.md`).
- A check for form fields that are hard to tell apart from the page: a text field, text area or select whose background, border, outline and sharp shadow all have a contrast below 3:1 with the page around it (WCAG 1.4.11). An edge drawn on a wrapper close around the field counts, such as a search bar with a button in it. Disabled and read-only fields are not checked. It goes to “Needs manual review” (`tasks/TASK-42.md`).
- “Save as CSV” and “Save as JSON” next to “Copy report”: the same content as the Markdown report, with the WCAG criteria and the help link of each rule, and the comparison with the previous check. The file is made in the browser and saved like any download; no new permission (`tasks/TASK-43.md`).
- “Copy as ticket” on every finding: one finding as a Markdown ticket with the page, the role, the WCAG criteria, what is wrong, who is affected, how to fix it and up to 10 elements (`tasks/TASK-44.md`).
- “Check by hand”: a short list of 9 things an automated check cannot judge (keyboard, focus order, keyboard traps, focus hidden under other parts, the meaning of alt texts, headings and link texts, error messages, zoom and reflow, captions), each with how to check it, the role and the WCAG criteria. It is shown under the result and hidden until opened; the ticks are kept for the tab and the page (`tasks/TASK-45.md`).

### Changed
- Own checks were review-only until now. The motion check is the first own AAA check: it is shown with the AAA rules of axe, not under “Needs manual review”.

### Privacy
- No change: the same three permissions, nothing is sent anywhere. The new checks read the page and the style sheets it already has and download nothing.
- The ticks of “Check by hand” are kept in the memory of the browser (`storage.session`) with the page address, until the tab is closed or the browser is closed. On another page the list starts empty.
- “Save as CSV” and “Save as JSON” make the file in the browser; it goes only to your device.

### Internal
- Test pages for pasting, error messages, motion (handled, not handled and with a style sheet from another address) and field edges, with unit and browser tests. A test that the AAA ids of own rules match the rules.
- Unit tests for the CSV, JSON and ticket texts and the file names, and browser tests for saving, the ticket and the checklist, on a narrow touch screen too.
- All test pages were run in Firefox Developer Edition 163 with the release build: the same results as in Chromium.

## 0.2.5 - 2026-12-18

### Added
- Firefox for Android 142 or newer: the Firefox package now says it works there, so addons.mozilla.org offers it on Android. There the extension is opened from the browser menu, under Extensions, and its window takes the width of the phone screen; on a computer it stays as it was (`tasks/TASK-37.md`).
- A check for keyboard focus that the page hides: a link, button or field whose focus outline the page's style sheets take away (`outline: none`, a zero width or a transparent outline) while no focus rule draws another sign, such as a ring, a box shadow, a border, a background or an underline. Hiding the outline for mouse clicks only (`:focus:not(:focus-visible)`) is fine and not reported. Each such element gets an item under “Needs manual review”, never an issue. The check only reads the style sheets: it never moves focus or changes the page. Style sheets loaded from another address cannot be read by an extension; then the review says once that the focus styles from other addresses could not be checked (`tasks/TASK-34.md`).
- A check for keyboard focus that gets lost: you delete a row or confirm a dialog, the element you were on disappears, and focus falls back to the start of the page. One check of the page cannot see this, so from the first “Check page” the extension watches the page until it is reloaded. The next check lists what was lost under “Needs manual review”, and “Show on page” outlines the part of the page where it happened. A page that moves focus itself within a second is fine, and so is a change of the address. When nothing was lost, the popup says since when the page is watched (`tasks/TASK-38.md`).

### Fixed
- A text cursor that the page makes blink by animating its color is no longer also reported as an invisible cursor. The check read the color of the current frame, so in about half of the checks, in Chrome and in Firefox alike, such a field got both items. It now gets only the item for a cursor animated by the page; a cursor that stays transparent is still reported as invisible (`tasks/TASK-36.md`).

### Privacy
- No change: the same three permissions, nothing is sent anywhere. The new check reads the style sheets the page already has and does not download any.
- The check for lost focus keeps what it saw only in the page, until the page is reloaded: the address and the place on the page, no text of the page. Nothing is watched before the first check.

### Internal
- Browser tests for the popup on a narrow touch screen (320 pixels wide, no scrolling sideways, buttons at least 24 by 24 pixels) and for its desktop width, and a test that only the Firefox package names Android.
- Test pages with focus styles, removed and replaced, and with a style sheet from another address, with unit and browser tests. The browser test server also serves `.css` files.
- A test page with lists and a dialog that lose or keep focus, with unit and browser tests. `SPEC.md` allows an own check that watches the page over time outside `axe.configure`.

## 0.2.4 - 2026-12-13

### Fixed
- The check for an invisible text cursor also finds a cursor made transparent with newer color syntax, such as `oklch(… / 0)` or `color-mix()` with `transparent`. Before, such a cursor got the item for a cursor that is hard to see, with “cannot tell” behind it. A cursor or a field background in such a color is now measured for contrast too (`tasks/TASK-35.md`).
- The check for a text cursor animated by the page speaks only when the page really animates the cursor color. Turning off the blinking alone (`caret-animation: manual`) gives a cursor that stands still, which is fine, so it no longer gets an item. An animation of the cursor color without it is now found, in Firefox too.

### Changed
- The advice for an animated text cursor speaks about the system setting for cursor blinking and about reduced motion. It no longer links the cursor to flashing content (WCAG 2.3.1): that criterion counts flashes of a large area, and a cursor is far too small for it.

### Privacy
- No change: the same three permissions, nothing is sent anywhere.

### Internal
- The test page with styled text cursors has fields for these cases, with unit and browser tests.

## 0.2.3 - 2026-12-10

### Added
- A check for buttons and links whose only name is the title inside their SVG icon. Browsers read that title, but some screen readers do not, so such a button or link gets an item under “Needs manual review”, never an issue. Text hidden with CSS does not count as a name. Buttons and links with no name at all are still reported as issues by axe-core (`tasks/TASK-30.md`).
- Checks of form fields, all under “Needs manual review”, never issues. axe-core accepts the grey hint text inside a field (the placeholder) as its label, but it disappears as soon as a person types: a field labelled only by it, and a format or rule like “DD/MM/YYYY” or “At least 8 characters” written only there, now get an item. Search fields are left out. The hint is recognised by its shape (digits, masks like “DD/MM/YYYY”, filler like “___”), not by words, so it works in any language (`tasks/TASK-32.md`).
- Password fields without `autocomplete` of `current-password`, `new-password` or `one-time-code`, and the sign-in name field before a password without `autocomplete="username"`, get an item too: password managers cannot fill or save them. axe-core's own autocomplete rule looks only at fields that already have the attribute (`tasks/TASK-33.md`).
- Compare two checks. When the same page is checked again in the same tab, also after a reload (the part after `#` does not count), the popup says how many issues were fixed, are new and are still there, marks new problems with “New”, shows the old number of elements, and lists what was fixed. The copied report has the same (`tasks/TASK-31.md`).

### Changed
- Clearer advice for buttons that show only an icon: the “Button has no name” text now says to give the icon image a text description, or to give the button a hidden name and hide the icon. The “Image has no text description” text says that an image in a button or link describes the action and is never marked as decorative when it is the only content.
- The advice for text that is hard to read against its background also says to keep the same hue, so the color stays recognizable: change only how light or dark it is.

### Privacy
- The last check of each tab is also kept in the memory of the browser (`storage.session`) until the tab is closed, so that the next check of the same page can be compared with it. Nothing new is sent anywhere or written to disk, and the permissions are the same three. The privacy policy says so.

### Internal
- A test page with the ways a button or link can get its name from an icon (`tests/fixtures/button-names.html`), with unit and browser tests.
- A test page with form fields, placeholders and sign-in forms (`tests/fixtures/forms.html`), with unit and browser tests.
- A plan for a check of a removed focus indicator, with the options and open questions for the owner (`tasks/TASK-34.md`). The roadmap has a backlog item with more ideas for form and focus checks.

## 0.2.2 - 2026-12-01

### Added
- Three checks of the text cursor (caret) in text fields, the first checks of our own beyond axe-core. A page that leaves the cursor alone gets nothing. A page that changes it gets an item under “Needs manual review”, never an issue: the cursor made invisible, a cursor with its own color that stands out less than 3:1 from the field, and a cursor that the page animates itself (`tasks/TASK-28.md`).

### Changed
- The check runs axe-core 4.14.1 instead of 4.14.0. A release with bug fixes only: fewer false alarms for empty table headers, links inside text, the size of click targets and `aria-controls`. Two fixes can find more: invalid zoom settings in the viewport tag, and the position of fixed and absolutely placed elements, which can change contrast and target size results either way. The same rules as before.

### Privacy
- The privacy policy covers both versions, Chrome and Firefox: it names both stores, uses the browser-neutral storage names (`storage.session`, `storage.local`) and says that the Firefox manifest declares that no data is collected. The same text is on the website page `/privacy`. No change in what the extension does.

### Internal
- `docs/ROADMAP.md` has a list of checks to repeat once a month: a new axe-core version, the experimental axe rules, and the browser support of the CSS properties that our own checks read.

## 0.2.1 - 2026-11-14

### Added
- Plain A11y for desktop Firefox 140 or newer (addons.mozilla.org). The same checks and the same three permissions; the manifest says that no data is collected. How to try the build and what was checked: `docs/FIREFOX.md` (`tasks/TASK-26.md`).

### Changed
- The kept result of a tab and the number on the icon are also dropped when a page changes its address without loading (`history.pushState`, a change of the `#fragment`) in Firefox, which reports these changes differently from Chrome. Nothing changes in Chrome.

### Privacy
- No change: the same three permissions, no network requests, no data collected.

### Internal
- The manifest is built per browser (`wxt.config.ts`): only the Firefox build carries the add-on id `plain-a11y@bereg.dev`, the minimum Firefox version and the data collection line. New scripts `build:firefox` and `zip:firefox` (the second also makes the archive of the sources that Mozilla asks for). The release routine for two stores is in `tasks/TASK-27.md`.

## 0.2.0 - 2026-11-02

### Added
- The popup keeps the result of the last check of a tab. Closing and opening it again on the same page shows the same lists, with the time of the check and a note to press “Check page” to check again. The result is dropped when the tab loads another page (also after going back, a reload, a change of the address by a single-page site or of the `#fragment`) and when the tab is closed (`tasks/TASK-23.md`).
- After “Check page”, the icon shows the number of **elements** with issues on that tab, in red. When there are no issues but there are items for a manual review or AAA recommendations, it shows a yellow “!”. It is empty when nothing is found, because an automated check cannot say that a page is accessible. The tooltip names the three groups: “8 issues, 14 to review by hand, 21 AAA recommendations”. The icon is cleared when the tab loads a page, also on single-page sites where Chrome keeps it (`tasks/TASK-19.md`, `tasks/TASK-23.md`, `tasks/TASK-24.md`).

### Changed
- The summary line of the popup counts elements and shows the three groups: “Issues found: 8 (5 kinds). Needs manual review: 14 (5 kinds). AAA recommendations: 21 (1 kind).” Before, it showed the number of kinds of problem.
- The rule `label-content-name-mismatch` is now listed under “Needs manual review”, not under issues. A visible text that is not part of the accessible name is often fine (a link “Notifications” that shows “5”), and a person decides.
- The short description in the manifest is now the one in `store/listing.md` (the store shows the manifest text), and a test keeps the two equal.

### Privacy
- The last result of a tab is kept in `storage.session`, that is in the memory of the browser, until the page changes, the tab is closed or the browser is closed. It is never sent anywhere. No new permission. `PRIVACY.md`, the website policy and the store text say so.

### Internal
- Browser end-to-end tests in the repository (`npm run test:e2e`, 33 tests, `tasks/TASK-20.md`). Rules for contributors (`CONTRIBUTING.md`, `SECURITY.md`, an issue form for pages where the check goes wrong). The process files and task files are in English.

## 0.1.0 - 2026-10-30

Launch of the base version: the first version in the Chrome Web Store.

### Added
- “Check page” runs axe-core 4.14.0 on the current tab. Problems are grouped by severity (Critical, Serious, Minor) and by role (Design, Content, Code), with a role filter that is remembered.
- A plain-language entry for 94 rules: what is wrong, who is affected, how to fix it. Rules without an entry show the axe text and the role Code.
- “Show on page” outlines the element and scrolls to it, also inside open shadow DOM. Elements with no visible area are shown through their nearest visible parent, or the popup says that nothing can be outlined. The page markup is restored exactly.
- A “Needs manual review” section for cases the engine could not decide, not counted as issues.
- An “AAA recommendations” block, not counted as issues, which can be hidden.
- “Copy report” puts a Markdown checklist on the clipboard, grouped by role.
- The `target-size` rule (WCAG 2.2 AA) is turned on.

### Privacy
- Three permissions only: `activeTab`, `scripting`, `storage`. No network requests, no remote code.
