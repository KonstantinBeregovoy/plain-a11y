# Plain A11y for Firefox

The same code builds a package for desktop Firefox (Manifest V3). Stage: `tasks/TASK-26.md`. The same package is also for Firefox for Android 142 or newer (`tasks/TASK-37.md`, see “Firefox for Android” below).

- Needs Firefox 140 or newer. The manifest asks for 140 because that is the first version that understands the line saying that the extension collects no data (`data_collection_permissions`), which addons.mozilla.org (AMO) requires from new extensions.
- Same three permissions as in Chrome (`activeTab`, `scripting`, `storage`), no host permissions, no network requests.
- The add-on id is `plain-a11y@bereg.dev`. It is permanent for the AMO listing: it cannot be changed later without making a new add-on.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build:firefox` | Builds the extension into `.output/firefox-mv3` |
| `npm run zip:firefox` | Makes the two archives for AMO: `.output/plain-a11y-<version>-firefox.zip` (the package) and `.output/plain-a11y-<version>-sources.zip` (the sources) |

WXT builds Manifest V2 for Firefox unless `--mv3` is given, so use these scripts and not `wxt build -b firefox` by hand.

## Try it in Firefox (temporary install)

1. `npm install`, then `npm run build:firefox`.
2. In Firefox open `about:debugging#/runtime/this-firefox`.
3. Click “Load Temporary Add-on…” and choose `.output/firefox-mv3/manifest.json`.
4. Open a normal page (not `about:` or the add-ons site), click the Plain A11y button in the toolbar (if it is not there, open the puzzle-piece “Extensions” menu and pin it), and press “Check page”.

A temporary add-on is removed when Firefox closes. An unsigned package cannot be installed for good in the normal release of Firefox: for that it must be signed by AMO (below), or you can use Firefox Developer Edition or Nightly with `xpinstall.signatures.required` set to `false`.

## Send it to addons.mozilla.org (the owner does this)

You need a free Firefox account and a developer profile on <https://addons.mozilla.org/developers/>. The screens below follow Mozilla's current flow; if a screen differs, follow the screen.

1. Build both archives from a clean checkout of `main`: `npm ci`, `npm run test`, `npm run zip:firefox`.
2. Developer Hub → “Submit a New Add-on”. Choose how to distribute: “On this site” (a public listing). “On your own” only signs the file and gives it back, with no listing.
3. Upload `.output/plain-a11y-<version>-firefox.zip`. AMO checks it automatically. Expect warnings from `axe-core` and React (see “About the warnings” below) and none from our own code.
4. Compatibility: from 0.2.5 the manifest names both Firefox for desktop and Firefox for Android (`gecko_android`), and AMO takes it from there. If the form still shows the choice, both must be ticked.
5. “Do you need to submit source code?” → Yes. Upload `.output/plain-a11y-<version>-sources.zip` and paste the notes for the reviewer from `store/firefox.md`.
6. The listing: all texts and fields are in `store/firefox.md`.
7. Submit and wait for the review. Mozilla reviews automatically first and may also review by a person; do not count on a fixed time.
8. For every next version: raise `version` in `package.json`, run `npm run zip:firefox` and upload both archives again as a new version of the same add-on. Keep the version number the same as in the Chrome Web Store.

### About the warnings

`web-ext lint` (10.10.0, 17 December 2026) on `.output/firefox-mv3` gives 0 errors and 12 warnings: 9 about `Function(...)` (in the content script, from `axe-core` and the libraries it bundles) and 3 about assigning `innerHTML` (axe-core and React). All twelve come from the libraries. Until 0.2.4 there was a thirteenth, saying that Android needs Firefox 142 for the data collection line; the Android minimum is now 142, so it is gone.

## What was checked, and what was not

Checked on 4 November 2026, in Firefox Developer Edition 160.0 (a temporary install, driven by a script outside the repository):

- The package installs, the popup opens as an extension page, and the id is `plain-a11y@bereg.dev`.
- The check finds the same rules as in Chromium on five fixture pages of `tests/fixtures`: the five rules on `basic.html`, the review-only rule on `mismatch.html`, nothing on `clean.html`, the two review items on `review.html`, the AAA item on `aaa.html`.
- The badge: red with white text and the number of elements, a yellow “!” with black text when only review items are left, the tooltip text.
- The last result of a tab is kept in `storage.session` and never in `storage.local`; it is dropped, with the badge, when the tab loads another page and after `history.pushState`.
- “Show on page” outlines exactly one element and removes the outline.
- The rebuild from `plain-a11y-<version>-sources.zip` (`npm ci`, `npm run build:firefox`) is identical, file by file, to `.output/firefox-mv3`.
- `web-ext lint`: 0 errors, 13 warnings (above).

Checked again on 13 December 2026, in Firefox Developer Edition 163.0, the same way, for `tasks/TASK-35.md`: `caret.html`, `basic.html`, `clean.html` and `forms.html` give the same results as in Chromium, the text cursor whose color the page animates included. Firefox does not know `caret-animation`; the check does not need it.

Checked again on 17 December 2026, in Firefox Developer Edition 163.0, the same way, for `tasks/TASK-38.md`: on `focus-loss.html` the lost focus check gives the same items and targets as in Chromium (19 of 19 cases of a script outside the repository: the bad list, the good and late lists, the dialog with cancel and confirm, the hidden button, the shadow list, a Tab right after a loss, and the noise). Firefox 163 fires no `focusout` when the focused element is removed, so the check also watches changes of the page; without that, the bad list and the Tab case found nothing.

Checked again on 18 December 2026, in Firefox Developer Edition 163.0, the same way, for release 0.2.6 (`tasks/TASK-39.md` to `tasks/TASK-45.md`): all 18 fixture pages give the same issues, review items with their targets and AAA items as in Chromium, `paste.html`, `errors.html`, `motion.html`, `motion-handled.html`, `motion-remote.html` and `field-border.html` included. The manual checklist keeps its ticks in `storage.session` for the tab and the page, shows them again after the popup is opened again, starts empty on another page and is removed when the tab is closed. A popup put into a page in an `iframe` has no `storage.session` in Firefox; the real popup is not in a frame.

Checked again on 25 December 2026, in Firefox Developer Edition 163.0, the same way, for release 0.2.7 (`tasks/TASK-48.md`): all 19 fixture pages give the same issues, review items and AAA items, with the same elements, as in Chromium. “Learn more” opens the rule on the website in a new tab. The popup was open as an extension page in a tab, so a person should press the link once in the real popup.

Checked again on 27 December 2026, in Firefox Developer Edition 163.0, the same way, for release 0.2.8 (`tasks/TASK-49.md`): all 20 fixture pages give the same issues, review items and AAA items, with the same elements, as in Chromium. With own colors on (`browser.display.document_color_use` = 2) every focus sign found on `forced-colors.html` is really gone, and the exceptions stay.

Checked on 31 December 2026 for release 0.2.9 (`tasks/TASK-50.md`), in a smaller way: the check file of the Claude Code plugin, run in the Firefox of Playwright, gives the same issues, review items and AAA items, with the same elements, as in Chromium on all 21 fixture pages. The built extension was not loaded into Firefox this time.

Found only in Firefox and fixed in this stage: for `history.pushState` and a change of the `#fragment` Firefox sends `tabs.onUpdated` with status `complete` and a new `url`, not status `loading` as Chrome does. Without the fix the kept result and the badge stayed after such a change (single-page sites). `startsNewPage` in `src/background/lastResult.ts` now treats both as a new page.

Not checked, so a person should do it before sending the package:

- The real path: a click on the toolbar button in a normal profile gives `activeTab` for that tab. The script used a copy of the package with the host permission, because a driven browser cannot click the toolbar button. This is the first thing to try in the temporary install above.
- That Firefox sends the new `url` in `tabs.onUpdated` for `pushState` when only `activeTab` is granted (the script had the host permission). If it does not, a result can stay after a single-page navigation in Firefox, and the answer is a note in the listing or the `tabs` permission, which is the owner's decision.
- The look of the popup in Firefox (size, fonts, dark theme, forced colors), keyboard use and a screen reader (NVDA or VoiceOver with Firefox). The list is in `docs/a11y-checklist.md`.
- Windows and Linux. Firefox older than 140 (the package refuses to install there). Firefox for Android: see below.

## Firefox for Android

From 0.2.5 the Firefox package is also for Firefox for Android 142 or newer (`tasks/TASK-37.md`). Nothing else is built: the same package, the same three permissions.

- The manifest has `browser_specific_settings.gecko_android` with `strict_min_version` `142.0`. Without this key AMO treats an add-on as desktop only. 142 is the first Android version that understands the data collection line (`data_collection_permissions`); desktop needs 140.
- By the MDN compatibility data, Firefox for Android supports what the extension uses the same way as desktop Firefox: `activeTab`, `scripting.executeScript`, `storage.local` and `storage.session`, the popup of `action` and a background script. A background service worker is not supported there; the Firefox package does not use one.
- There is no toolbar on Android. The extension is opened from the browser menu, under Extensions, and the popup opens over the whole screen until it is closed. With a touch screen as the main pointer (`pointer: coarse`) the popup takes the width of the screen; on a computer it stays 360 pixels wide.
- Android grants the permissions at install; they cannot be refused there.

### Try it on a phone before a release (optional)

1. On the phone: turn on the Android developer options and USB debugging, then in Firefox → Settings turn on “Remote debugging via USB”. Connect the phone with a cable.
2. On the computer: install the Android Platform Tools so that `adb` works; `adb devices` must list the phone as `device`.
3. `npm run build:firefox`, then `npx web-ext run -t firefox-android --adb-device <id from adb devices> --firefox-apk org.mozilla.firefox -s .output/firefox-mv3` (`org.mozilla.firefox_beta` for Beta, `org.mozilla.fenix` for Nightly).
4. To see errors: on the computer open `about:debugging`, connect to the phone and inspect the main process.

### What to check on the phone

The list is in `tasks/TASK-37.md` (“What the owner checks on the phone”): the add-on installs from AMO, the menu opens the popup and “Check page” works on the open page (this is the real test of `activeTab` on Android), the popup fits the screen and is easy to use with a finger, what “Show on page” looks like while the popup covers the page, and the kept result.

Checked so far: only in Chromium with an emulated touch screen 320 pixels wide (`tests/e2e/popup.spec.ts`). Not checked: a real phone.
