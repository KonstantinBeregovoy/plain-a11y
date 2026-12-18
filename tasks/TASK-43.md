# TASK-43: Save the result as CSV and as JSON

Goal: a person can take the result out of the popup into a spreadsheet or another tool, not only paste the Markdown report. Part of release 0.2.6, “the result outside the popup” (`docs/ROADMAP.md`).

## What exists now
- “Copy report” copies a Markdown report (`src/report/toMarkdown.ts`): issues by role, “Needs manual review”, AAA recommendations only when the AAA block is shown, and the comparison with the previous check of the same page.
- The page address in the report keeps only scheme, host and path (`formatPageUrl`), because query strings can carry tokens.
- A finding (`ViolationItem`) has the rule id, the axe help text, the impact, the number of elements and the selectors. It has no WCAG criterion and no link.

## Decisions taken here (simplest reasonable; see “Questions for the owner”)
1. Two buttons next to “Copy report”: “Save as CSV” and “Save as JSON”. Each makes a file in memory (`Blob`) and saves it with a link that has the `download` attribute. No new permission: the `downloads` API is not used.
2. One row per rule (per finding), the same as the popup, the Markdown report and the comparison. The selectors of the elements are in one cell, one per line. Reason: the comparison is by rule, and selectors change when the page changes.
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

## Results
(to be written)

## Questions for the owner
(to be written)
