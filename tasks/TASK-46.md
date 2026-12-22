# TASK-46: A Claude Code skill that runs the same checks on a page under development

Goal: a developer who works on a site with Claude Code can ask Claude to check a page for accessibility problems. Claude runs the checks of the extension (axe-core with our options, our own `plain-` checks and the plain-language dictionary) on the page in a real browser, reads the result, finds the place in the code, fixes it and checks again. The skill is a Claude Code plugin that lives in this repository and can be installed from it, and later submitted to the Anthropic plugin directory.

## Owner's decisions (21 December 2026)
1. Make it. The owner submits it to the directory and does every registration; Claude does the rest and writes the instructions.
2. The owner has the Max plan, so the owner can submit from the own account. The owner has the domain `bereg.dev`, for Verified status later if it is ever needed.
3. In this repository, as in the proposed plan: the plugin in a new folder, built from the same sources as the extension.
4. After the first build (21 December 2026): Playwright from the user's project is the way to get a browser; the site gets a section about the skill (a separate pull request in the website repository); the names stay `plain-a11y` and `check-accessibility`.

## How it works
1. `src/skill/entry.ts` is built with Vite (already in the project through WXT) into one readable, not minified file: `plugin/plain-a11y/skills/check-accessibility/scripts/plain-a11y-check.js`. It holds axe-core, our own checks and the dictionary, and puts one function on the page: `window.plainA11y.check()`. The function runs the same steps as the content script of the extension (`axe.configure(OWN_RULES_SPEC)` once, `resetFocusStyles()`, `resetMotionState()`, `axe.run(document, AXE_RUN_OPTIONS)`, `buildCheckResult(results, AAA_BLOCK_RULE_IDS)`, lost focus since the file was put on the page) and gives the result in the shape of the JSON export (`toExportData`, AAA included), with the start of the markup of each element added for finding it in the code.
2. `plugin/plain-a11y/skills/check-accessibility/scripts/check.mjs` is a small readable Node script: it opens the given addresses in headless Chromium with the Playwright of the user's project, puts the file on each page, calls the function and prints one JSON document. It installs nothing and downloads nothing. Without Playwright in the project it says how to install it and stops.
3. `SKILL.md` tells Claude when to use the skill, how to run the script, how to read the result (issues are fixed; items to review and AAA recommendations are never presented as errors; never say the page is accessible), and what a person still checks by hand (the nine items of the manual checklist of TASK-45).
4. `plugin/plain-a11y/.claude-plugin/plugin.json`, `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md` and the axe-core licence. `.claude-plugin/marketplace.json` in the root of the repository makes the repository a plugin marketplace.

## Why not the browser that Claude already has
The file is about 1.6 MB. Claude cannot put a file of that size into a page through the tools of the built-in browser or of Claude in Chrome: they take the script text in the call. Playwright can put a file from the disk into the page. The rules of the directory also do not let a plugin download Chromium or npm packages (without Verified status), so the browser comes from the user's project.

## Steps
1. `src/skill/entry.ts` and `vite.skill.config.ts`; the script `npm run build:skill`.
2. The plugin folder, `check.mjs`, `SKILL.md`, the plugin and marketplace files, README, licences.
3. Tests: unit tests for the parts that do not need a browser (`tests/skill.test.ts`); browser tests (`tests/e2e/skill.spec.ts`) that run the built file on every fixture page and compare the rules found with what the extension finds on the same page, and that run `check.mjs` on a fixture page.
4. `SPEC.md` (the skill as a second way to run the checks), `README.md`, `docs/ROADMAP.md`, `docs/PROJECT_LOG.md`, `CHANGELOG.md`.
5. `claude plugin validate` on the plugin folder and on the marketplace, when the command is available.
6. Instructions for the owner: installing from GitHub, trying it on a project, and submitting to the directory.

## Acceptance criteria
- `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e` pass. The extension package and its permissions do not change.
- `npm run build:skill` makes the same file from the same sources every time; a test fails when the committed file is older than the sources.
- On every fixture page the file finds the same rules, in the same lists (issues, review, AAA), with the same number of elements, as the extension.
- `check.mjs` prints valid JSON for a fixture page, makes no request to any address other than the pages it was given, and exits with a clear message for an address that cannot be opened.
- The plugin folder has no symbolic links, no `node_modules`, no system files, a README of more than 40 words and a licence.
- Breaking a part on purpose makes a test fail.

## Do not
Add a dependency. Download a browser or a package from the plugin. Send anything anywhere. Change the extension. Present items for manual review or AAA recommendations as errors.

## Known limits
- The checks need Playwright and its Chromium in the user's project.
- The directory takes a plugin with scripts, and `allowed-tools` beyond Read, Grep, Glob and LS, only from a Verified organization (see Results, 11). The documentation of the directory, read on 21 December 2026, said less than the validator: it named only a hold for a person to read files over 256 KiB.
- Pages behind a login, and states that appear only after clicks, are not reached by the script in this stage.
- Lost focus is watched only while the script has the page open, so it is rarely found.

## Questions for the owner
Answered on 21 December 2026, see the owner's decisions above.

## Results
1. Done as in the steps. The plugin is `plugin/plain-a11y` (version 0.1.0), the marketplace is `.claude-plugin/marketplace.json`, the skill command is `/plain-a11y:check-accessibility`.
2. The check file is 1.6 MB, not minified; two builds give the same bytes. `tests/skill.test.ts` builds it again into a temporary folder and fails when the committed file differs.
3. Each finding carries `html`: the start of the markup of up to 10 elements, cut to 300 characters, read from the axe list the finding came from. It is not in the extension's JSON export; it is there so that Claude can find the element in the code.
4. Browser tests (`tests/e2e/skill.spec.ts`, 22): on all 18 fixture pages the file finds the same rules with the same number of elements in issues, review and AAA as the extension; `check.mjs` prints JSON for a page and asks the server for nothing but that page (a favicon request of the browser itself is allowed), reports an address it cannot open with exit code 1, and exits with 2 without an address.
5. Mutation: the file built without our own checks fails 10 browser tests and the freshness test; restored, everything passes.
6. `claude plugin validate` (Claude Code 2.1.353) passes for the plugin folder and the marketplace with nothing to report, after two warnings were fixed: no icon (a 512 px `icon.png` made from `scripts/icon.svg` by `npm run icons`; the directory takes the listing icon only at the first submission) and no marketplace description.
7. The extension package does not change: `npm run build` and the Firefox package are as before (299 012 bytes). The sources archive for addons.mozilla.org leaves out `plugin/` (`zip.excludeSources` in `wxt.config.ts`), so it grows only by `src/skill` and `vite.skill.config.ts`.
8. `.DS_Store` is added to `.gitignore`: the directory refuses a plugin folder with system files, and a test checks the files git would commit.
9. Commands: `npm run typecheck` clean; `npm run test` 392 passed (32 files); `npm run test:e2e` 118 passed; `npm run build:skill`, `npm run zip:firefox` built.
10. Not tried yet: the skill in a real Claude Code session on a real project. The owner tries it first (see the instructions in the pull request).
11. Directory submission, 21 December 2026. The validation of the directory (`main` at `b61c978`, 7 checks) passed the source, the size limits, the manifest and the MCP check, and failed two: “Skills, agents, commands, hooks” and “Directory lints”. Both blocking findings say the same thing: an organization that is not Verified may ship only Markdown, text, JSON, YAML and images (non-image files at most 500 KiB together), and `allowed-tools` only Read, Grep, Glob and LS. The plugin needs `check.mjs`, the 1.6 MB check file and Bash to run them, so it cannot pass as a community plugin; the checks cannot be made without code. The plugin was not submitted and no appeal was sent (a decision can be appealed only once).
12. Verified status, 21 December 2026. The owner proved the domain `bereg.dev` with a DNS TXT record in Cloudflare (the record stays) and sent the request in the developer portal (Help and appeals, Request verified) as an independent developer, legal name Konstantin Beregovoy, website `https://bereg.dev`: case `CASE-AFB4861B`, open. A person at Anthropic decides; the portal says Verified is for a real company, so the answer is not certain. Replies show only on the case page. If it is granted: validate again in the submission and go on. If not: the plugin stays installable from this repository (`claude plugin marketplace add KonstantinBeregovoy/plain-a11y`), as the website already says.
