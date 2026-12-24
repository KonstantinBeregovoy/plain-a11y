# Plain A11y privacy policy

Last updated: 25 December 2026.

## In short

Plain A11y collects nothing and sends nothing. All work happens in your browser.

This policy covers both versions: Plain A11y for Chrome (Chrome Web Store) and Plain A11y for Firefox (addons.mozilla.org). They are built from the same code, ask for the same three permissions and handle data in the same way.

## What happens to data

- **Page content.** When you press “Check page”, the check runs on the current tab right in the browser. The page content and the result of the check are not sent anywhere. The result is kept only in the memory of the browser, as described in the next points.
- **Last result of a tab.** After a check, the extension keeps the result for that tab: the list of problems with the selectors of the elements, the page address and the time of the check. This lets you open the window again on the same page and see the result again. It is kept in the memory of the browser (`storage.session`) and is never sent anywhere. It is removed when the tab loads another page, when the tab is closed and when the browser is closed.
- **Previous check of a tab.** To show what changed when you check the same page again, the extension also keeps the last check of each tab: the same lists, the page address and the time. Unlike the last result, it stays when the page is reloaded or the tab loads another page, and the next check replaces it. It is kept in the memory of the browser (`storage.session`) and is never sent anywhere. It is removed when the tab is closed and when the browser is closed.
- **Lost focus on a page.** After the first check of a page, the extension watches on that page whether keyboard focus gets lost, until the page is reloaded. It keeps only the page address and where on the page focus was lost, no text of the page, in the memory of that page, so that the next check can show it. It is never sent anywhere. It is gone when the page is reloaded, when the tab loads another page and when the tab is closed.
- **Ticks of “Check by hand”.** The popup has a short list of things to check by hand. When you tick an item, the extension keeps the ticked items of that tab and the page address, so that the ticks are there when you open the window again on the same page. They are kept in the memory of the browser (`storage.session`) and are never sent anywhere. On another page the list starts empty and the next tick replaces them. They are removed when the tab is closed and when the browser is closed.
- **Number on the icon.** After a check, the extension shows on its icon for that tab the number of elements with issues, or a yellow mark when there are no issues but there are items for a manual review or AAA recommendations. This is kept by the browser for that tab only, until the tab loads another page or is closed. The extension does not save it and does not send it anywhere. When nothing is found, the icon shows nothing.
- **Clipboard.** The extension writes to the clipboard only when you press “Copy report” (the report) or “Copy as ticket” (one finding). It cannot read the clipboard.
- **Saved files.** “Save as CSV” and “Save as JSON” make a file with the report in the browser and save it to your device, like any download. The file is not sent anywhere, and the extension does not keep a copy.
- **“Learn more” links.** Every finding has a link to the description of its rule on the website of the extension, a11y-ext.bereg.dev. Nothing is loaded until you press it; then your browser opens the website in a new tab, like any link. The link carries only the name of the rule, after the `#` sign, a part of the address that browsers do not send to the server. It carries nothing about the page you checked or its result. What the website itself does is described under “This website” in the policy on the website.
- **Settings.** Only two choices are saved: the selected role filter (“All”, “Design”, “Content” or “Code”) and whether the “AAA recommendations” block is shown or hidden. They are stored locally in the browser (`storage.local`) and never leave your device.

## What the extension does not have

- No server, no accounts and no sign-up.
- No analytics, counters or tracking.
- No network requests. The check turns off the loading of page resources that axe-core can otherwise do.
- No remotely loaded code. All code is inside the extension package.
- Data is not sold, not shared with third parties and not used for advertising.

In Firefox, the manifest of the extension also declares that it collects no data (`data_collection_permissions` is `none`).

## Permissions

- `activeTab`: access to the current tab only after you click the extension icon.
- `scripting`: running the check on that tab.
- `storage`: saving the selected role filter and the choice to show or hide the AAA block, keeping the last result of a tab in the memory of the browser until the tab loads another page, and keeping the last check of a tab and the ticks of “Check by hand” there until the tab is closed, to compare the next check with it and to show the ticks again.

The extension does not request access to all sites.

## Questions

You can ask a question or report a problem by email to contact@bereg.dev, or through the Issues section of the project repository.
