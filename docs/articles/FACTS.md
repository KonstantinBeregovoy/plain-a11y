# Facts for the articles

One page with the numbers and claims that the drafts use, and the command that proves each. They were checked on 12 December 2026, on `main` of both repositories, with version 0.2.3 in both stores. A value marked “not re-checked on 12 December 2026” could not be checked locally and is kept from an earlier check. Check them again before you publish a part, and change this file first, then the text.

## The product

| Fact | Value | How to check |
| --- | --- | --- |
| First commit of the extension | 27 October 2026 | `git log --reverse --format=%ad --date=short \| head -1` |
| In the Chrome Web Store | since 30 October 2026 (version 0.1.0); version 0.2.3 since 11 December 2026 (not re-checked on 12 December 2026) | the store page, `docs/PROJECT_LOG.md` |
| On addons.mozilla.org (desktop Firefox 140 or newer) | since 14 November 2026 (version 0.2.1); version 0.2.3 since 10 December 2026 (not re-checked on 12 December 2026) | the store page, `docs/PROJECT_LOG.md`, `CHANGELOG.md` |
| axe-core | 4.14.1, pinned; 105 rules, 90 on by default | `node -e "const a=require('axe-core');console.log(a.version,a.getRules().length)"` |
| Rules with a plain-language entry | 102 (90 default, `target-size`, 3 AAA, 8 own checks: 3 of the text cursor, 1 of buttons and links named by an icon, 2 of placeholders, 2 of sign-in fields) | `tests/dictionary.test.ts` |
| Permissions | `activeTab`, `scripting`, `storage`; no host permissions; the same in the Chrome and the Firefox build | `.output/chrome-mv3/manifest.json`, `.output/firefox-mv3/manifest.json` |
| Runtime dependencies | `axe-core`, `react`, `react-dom` | `package.json` |
| Package size | about 287 KB zip for Chrome and about 287 KB for Firefox (axe-core is most of it) | `npm run zip`, `npm run zip:firefox` |
| Source | 32 files, about 3,800 lines of TypeScript, TSX and CSS | `git ls-files src` (the `.ts`, `.tsx` and `.css` files) |
| The content script | about 890 lines in 8 files (`src/content`): the run options, the message handler and the highlighter, and 5 files of our own checks | `wc -l src/content/*.ts` |
| Not checked by the engine | the content of iframes, closed shadow roots, `chrome://` pages and the Chrome Web Store | `README.md` |

## The tests

| Fact | Value | How to check |
| --- | --- | --- |
| Unit and component tests (Vitest) | 231, about 3,000 lines | `npm run test` |
| Browser tests (Playwright) | 46 in Chromium, about 800 lines, 12.5 s for the whole run (`README.md` and `docs/PROJECT_LOG.md` still say 44) | `npm run test:e2e`, `npx playwright test --list` |
| Website tests | 105 | `npm test` in the site repository |
| Popup states audited with axe in a real browser | 14 (7 states, light and dark), plus others for review and AAA: 0 violations (not re-checked on 12 December 2026: scripts outside the repository). The browser tests still run axe on the popup page in light and dark: 0 violations | `docs/PROJECT_LOG.md`, `tests/e2e/popup.spec.ts` |
| Website audit | 4 pages, widths 1280 and 320, light and dark: 16 runs, 0 violations, no sideways scroll (not re-checked on 12 December 2026; the site has 5 pages now, the changelog page came later) | a script outside the repository, see part 7 |
| Mutation checks of the e2e tests | 6 things broken on purpose; each time the right test failed; 2 weak tests found and fixed | `tasks/TASK-20.md`, result 4 and 5 |

## The work

| Fact | Value | How to check |
| --- | --- | --- |
| Task files | 34 (`tasks/TASK-1.md` to `TASK-34.md`); 2 of them (29 and 34) are plans that wait for the owner | `ls tasks` |
| Commits in the extension repository | 125, merge commits included | `git rev-list --count HEAD` |
| Pull requests | 25 in the extension, 16 in the website repository, all merged | `gh pr list --state all --limit 200` |
| `main` protection | changes only through a pull request, no force push, no deletion | repository settings, Rules |

## The website

| Fact | Value | How to check |
| --- | --- | --- |
| Where | Cloudflare Workers static assets, `a11y-ext.bereg.dev`, deploys on every merge to `main` | `wrangler.jsonc` |
| Scripts of its own | none; one JSON-LD data block that the browser does not run | `tests/site.test.js` |
| Security headers | Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy, Cross-Origin-Resource-Policy | `curl -sI https://a11y-ext.bereg.dev/` |
| Visit counting | Cloudflare Web Analytics, automatic setup for the whole `bereg.dev` domain, visits from the EU excluded (the setup is not re-checked on 12 December 2026); disclosed on every page and in the privacy policy | Cloudflare dashboard, the privacy page |
| For search and assistants | canonical (every page except the 404 page), Open Graph, JSON-LD (`SoftwareApplication`, `Person`, `FAQPage`), `sitemap.xml`, `llms.txt`, `security.txt` | `curl` each address |

## Things that are not facts yet

- Number of installs, ratings and reviews: none are claimed. Add real numbers from the store console later, with the date.
- Whether `llms.txt` changes what AI assistants say about the project: not known. Part 7 says so.
- Whether Chrome versions other than the one used for the e2e tests reset the badge on navigation, and whether they send the `loading` event for `pushState`: not checked.
- How a screen reader user finds the popup: the manual checklist in `docs/a11y-checklist.md` is not done.
