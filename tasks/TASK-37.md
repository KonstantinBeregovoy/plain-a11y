# TASK-37: Firefox for Android

Goal: the Firefox package can be installed from addons.mozilla.org (AMO) in Firefox for Android, and the popup works on a phone screen. Desktop Firefox and Chrome work as before.

Asked for by the owner on 17 December 2026 (the backlog item “Firefox for Android” in `docs/ROADMAP.md`). The owner checks it on a phone after the new version is on AMO.

## What is known before the stage
From the MDN compatibility data (`mdn/browser-compat-data`, `webextensions`, read on 17 December 2026), Firefox for Android has the same support as desktop Firefox for what the extension uses: the `activeTab`, `scripting` and `storage` permissions, `scripting.executeScript`, `storage.local` and `storage.session`, `action` with `default_popup`, and a background script (`background.scripts`). It does not run a background service worker, which the Firefox package does not use. `browser_specific_settings.gecko_android` is understood from Firefox for Android 113, and `data_collection_permissions` from 142 (desktop: 140).

Mozilla's pages for Android (Extension Workshop, read the same day):
- Without `gecko_android` in the manifest, AMO treats the add-on as not for Android. With it, the Android compatibility comes from the manifest.
- There is no toolbar on Android. The extension is opened from the browser menu, under Extensions (Add-ons), and its popup opens over the whole screen until it is closed.
- Permissions are granted at install and cannot be refused there.
- An extension can be tried on a phone over USB with `web-ext run -t firefox-android`.

`web-ext lint` already said for the desktop package (`tasks/TASK-26.md`) that Android needs 142 for the data collection line.

## Steps
1. `wxt.config.ts`: the Firefox manifest gets `browser_specific_settings.gecko_android` with `strict_min_version` `142.0`. The Chrome manifest does not change.
2. The popup: on desktop it stays 360 pixels wide. With a touch screen as the main pointer (`pointer: coarse`, which is the case on a phone) it takes the width of the screen, so it fits a narrow phone and leaves no empty strip on a wide one.
3. Tests: the Android key is in the Firefox manifest only, with a minimum of at least 142. In the browser, with a touch screen emulated and the screen 320 pixels wide, the popup with a result has no horizontal scroll and its buttons are at least 24 by 24 pixels; without the touch screen the popup is 360 pixels wide as before.
4. Documents: `docs/FIREFOX.md` (Android: how it opens, how to try it on a phone, what to check), `store/firefox.md`, `CHANGELOG.md`, `README.md`, `docs/ROADMAP.md`, `docs/PROJECT_LOG.md`. The website says “desktop Firefox”: a paired pull request in the website repository.
5. `web-ext lint` on the Firefox package (run once with `npx`, not added to the project).

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run zip`, `npm run zip:firefox` and `npm run test:e2e` pass.
- The Chrome manifest is the same as before. The Firefox manifest has the same three permissions and no host permissions.
- `web-ext lint` gives no error and no warning about Android.
- A test fails when the Android key is removed, when it leaks into the Chrome manifest, or when the popup keeps its desktop width on a narrow touch screen.

## Do not
Change the permissions, the checks, the content script or the pinned versions. Add dependencies. Change the full description in the stores (it must stay the same for Chrome and Firefox).

## What the owner checks on the phone (after the version is on AMO)
1. The add-on page on AMO in Firefox for Android offers it, and it installs.
2. Menu → Extensions → Plain A11y opens the popup, and “Check page” checks the open page. This is the real test of `activeTab` on Android: the browser tests cannot click the menu.
3. The popup fits the screen: no scrolling sideways, the text is readable, the buttons and checkboxes are easy to press with a finger, the dark theme works.
4. “Show on page”: the popup covers the page, so the outline is seen only after the popup is closed. Is that good enough, or does it need a change?
5. The kept result: open the popup again on the same page and the result is there.

If step 2 fails, the Android key comes out in the next version, so that AMO stops offering it on Android.

## Results
1. `wxt.config.ts`: the Firefox manifest has `gecko_android` with `strict_min_version` `142.0`. The Chrome manifest has no `browser_specific_settings` and is otherwise the same as the Firefox one (the existing test). Both have only `activeTab`, `scripting` and `storage`, no host permissions.
2. `src/popup/style.css`: with `pointer: coarse` the body width is `auto` instead of 360 pixels. Nothing else in the popup changed.
3. Tests: 257 Vitest tests pass (256 before; 1 new for the Android key). 52 browser tests pass (50 before; 2 new). The touch screen is emulated in Chromium with `Emulation.setTouchEmulationEnabled`, which makes `pointer: coarse` match; at 320 pixels wide, with the result of `basic.html` shown, the body is 320 pixels wide, nothing sticks out to the right, no horizontal scroll, and every button is at least 24 by 24 pixels.
4. Breaking the fix on purpose (360 pixels kept with `pointer: coarse`) makes the narrow screen test fail (`Expected: 320, Received: 360`). Restored.
5. `web-ext lint` 10.10.0 (`npx`, not added to the project): 0 errors, 12 warnings, all from the libraries (9 `DANGEROUS_EVAL` in the content script, 3 `UNSAFE_VAR_ASSIGNMENT`). The warning about Android and the data collection line, there since `tasks/TASK-26.md`, is gone.
6. `npm run typecheck`, `npm run build`, `npm run zip` and `npm run zip:firefox` pass.
7. Not checked: a real phone or an Android emulator. The owner checks the list above once the version is on AMO.
