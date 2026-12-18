# TASK-43: Save the result as CSV and as JSON

Goal: a person can take the result out of the popup into a spreadsheet or another tool, not only paste the Markdown report. Part of release 0.2.6, “the result outside the popup” (`docs/ROADMAP.md`).

## What exists now
- “Copy report” copies a Markdown report (`src/report/toMarkdown.ts`): issues by role, “Needs manual review”, AAA recommendations only when the AAA block is shown, and the comparison with the previous check of the same page.
- The page address in the report keeps only scheme, host and path (`formatPageUrl`), because query strings can carry tokens.
- A finding (`ViolationItem`) has the rule id, the axe help text, the impact, the number of elements and the selectors. It has no WCAG criterion and no link.

## Decisions taken here (simplest reasonable; see “Questions for the owner”)
1. Two buttons next to “Copy report”: “Save as CSV” and “Save as JSON”. Each makes a file in memory (`Blob`) and saves it with a link that has the `download` attribute. No new permission: the `downloads` API is not used.
2. One row per rule (per finding), the same as the popup, the Markdown report and the comparison. The selectors of the elements are in one cell, one per line. Reason: the comparison is by rule, and selectors change when the page changes. Columns: List, Severity, Role, Title, Rule, Elements, Change, Elements before, Who is affected, How to fix, WCAG, Help URL, Selectors, Page, Date. Rules fixed since the previous check are rows at the end with the change “fixed” and 0 elements.
3. CSV: RFC 4180 (comma, double quotes around a cell with a comma, a quote or a line break, quotes doubled, CRLF between rows), a header row, UTF-8 with a byte order mark (BOM) so Excel reads the curly quotes and dashes of the texts correctly. A cell that starts with `=`, `+`, `-`, `@`, a tab or a carriage return gets a `'` in front, so a spreadsheet does not run it as a formula.
4. JSON: an object with `version: 1`, the page, the time of the check (ISO 8601, UTC), a note that the check covers only part of the requirements, the three lists, and the comparison or `null`. The shape is described in `src/report/toJson.ts`.
5. The same content as the Markdown report: AAA recommendations only when the AAA block is shown; the comparison (new, still there, the old number of elements, what was fixed) when there is one. The role filter does not apply, as for “Copy report”.
6. A finding also gets the WCAG success criteria (from the axe tags, for example `wcag143` → `1.4.3`) and the axe help link (`helpUrl`). They are kept with the result, so they are also in the ticket text (TASK-44).
7. File names: `plain-a11y-<host>-<YYYY-MM-DD>.csv` and `.json`, with the local date of the check. Characters of the host other than letters, digits, `.` and `-` become `-` (a port `:8080` is not allowed in file names on Windows).
8. A path through shadow roots is written as its selectors joined by ` >>> ` in CSV; JSON keeps the list as it is.

## Steps
1. `src/report/violations.ts`: keep `helpUrl` and the WCAG criteria (`wcag`) of a rule in `ViolationItem` (optional, so results kept by an older version still load).
2. `src/report/toJson.ts`: `toExportData` builds the shape, `toJson` writes it. Unit tests.
3. `src/report/toCsv.ts`: `toCsv` from the same shape, with the quoting and the formula guard. Unit tests.
4. `src/report/fileName.ts`: `exportFileName`. Unit tests.
5. `src/popup/saveFile.ts` and two buttons in `src/popup/App.tsx`. The result is announced in the existing `role="status"` area.
6. Popup tests (axe on the states with the new buttons) and browser tests: the `download` event in Chromium with the built extension, the file name and the content.
7. Firefox Developer Edition: the same with a temporary install, driven by a script outside the repository.

## Acceptance criteria
- “Save as CSV” and “Save as JSON” save a file in Chromium with the built extension; the file name and the content are as above.
- The page address keeps only scheme, host and path in both files.
- AAA recommendations are in the files only when the AAA block is shown.
- A cell that starts with `=`, `+`, `-` or `@` cannot run as a formula.
- The buttons are reachable with the keyboard, at least 24x24 px, with visible focus; the popup passes the axe tests.
- Permissions are still `activeTab`, `scripting`, `storage`; nothing is sent anywhere.
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass.

## Do not
Add the `downloads` permission or any other. Add a dependency. Put the query or the fragment of the address into a file. Send anything anywhere. Change the Markdown report.

## Known limits
- The browser decides where the file goes: straight to the downloads folder, or a “Save as” dialog, as the person set it up. The popup cannot know whether the file was saved, so it says only that the file was passed to the browser.
- The browser tests open the popup page in a tab. A real popup that closes while the file is saved could behave differently; this was checked by hand only where noted in “Results”.
- A rule whose elements are inside embedded frames has no selectors.
- Results kept by version 0.2.5 or older have no WCAG criteria and no link; those cells stay empty.

## Results (18 December 2026)
1. Done as in the steps. `src/report/violations.ts` keeps `helpUrl` and `wcag` (from tags such as `wcag143`; level tags such as `wcag2aa` are skipped). `src/report/toJson.ts` (`toExportData`, `toJson`, `EXPORT_VERSION = 1`), `src/report/toCsv.ts` (`toCsv`, `csvCell`, `selectorText`), `src/report/fileName.ts` (`exportFileName`); `formatDate` in `toMarkdown.ts` is now exported, the Markdown report itself is unchanged. `src/popup/saveFile.ts` and the buttons in `src/popup/App.tsx`; the three buttons sit in a wrapping row (`.actions` in `style.css`).
2. Download or clipboard: the download link works without a permission in both browsers, so no clipboard fallback was needed. The link is put into the document before the click, and the file is kept in memory for 60 seconds after it. The status area says “CSV file passed to the browser to save: <name>.” or “Could not save the CSV file.”; the message is cleared first, so saving again is announced again.
3. Deviation: the JSON time is ISO 8601 in UTC; the CSV “Date” column is the local date, as in the Markdown report. The CSV cell for WCAG is empty both when not known and when the rule is a best practice; JSON tells them apart (`null` and `[]`).
4. Tests: `npm run test` 319 passed (42 new across both stages: `tests/toJson.test.ts`, `tests/toCsv.test.ts`, `tests/fileName.test.ts`, three in `tests/violations.test.ts`, eight in `tests/popup.a11y.test.tsx`, `tests/toTicket.test.ts`). `npm run test:e2e` 71 passed (7 new in `tests/e2e/export.spec.ts`: the CSV and JSON downloads in Chromium caught with the `download` event, the comparison in the file, the ticket on the clipboard, the button size and focus, axe on the popup with a result in light and dark). `npm run typecheck`, `npm run build` and `npm run build:firefox` pass. The manifests still ask only for `activeTab`, `scripting`, `storage`.
5. Mutations (source changed, tests run, file restored): no formula guard (2 tests fail), no BOM (2), LF instead of CRLF (5), quotes not all doubled (3), the query kept in JSON (4), AAA exported while hidden (3), WCAG criteria not read (2), the host not cleaned in the file name (1), the link not put into the document (2). In the browser tests: no `download` attribute (2 fail).
6. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, the popup page in a tab, Enter pressed over WebDriver BiDi, a script outside the repository): both files are saved to the downloads folder with the right names (`downloadWillBegin` and `downloadEnd: complete`), the CSV has the BOM, the header, CRLF and 5 rows, the JSON has version 1, the page without the query, the WCAG criteria and the links; both saves are announced.
7. Not checked: the real toolbar popup. The tests open the popup page in a tab; `chrome.action.openPopup()` opens the popup in Chromium, but Playwright does not see that page, and WebDriver BiDi in Firefox cannot open it.
8. Not done here (the lead integrates): `CHANGELOG.md`, `README.md`, `PRIVACY.md`, the store texts and the website.

## Questions for the owner
1. One row per rule (chosen) or one row per element? Per element is easier to filter by element, but repeats the texts and does not match the comparison, which is by rule.
2. The CSV starts with a BOM, so Excel shows the curly quotes and dashes correctly. Some tools show the BOM as a stray character in the first header cell. Keep it?
3. The help link is the one axe gives: a page on dequeuniversity.com with `?application=axeAPI`. Our own rules link to the W3C “Understanding” pages. Keep the axe link, or point all rules to W3C?
4. Please try “Save as CSV” once by hand in the real popup in Chrome and in Firefox, also with the browser set to ask where to save each file: the popup can close while the dialog is open.
5. The files ignore the role filter, as “Copy report” does. Should they follow it?
6. `PRIVACY.md`: a sentence that a file is made only when the person presses the button, is saved by the browser on the computer, and is not sent anywhere?
