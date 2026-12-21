# Plain A11y for Claude Code

A Claude Code plugin with one skill, `check-accessibility`. It lets Claude check a page of the project you are working on for accessibility problems, find the place in the code, fix it and check again.

The checks are the ones of the [Plain A11y browser extension](https://github.com/KonstantinBeregovoy/plain-a11y): axe-core 4.14.1 with the WCAG 2.2 AA rules, three AAA rules and Plain A11y's own checks. Every finding comes with plain-language text: what is wrong, who it affects, how to fix it and who fixes it (design, content or code). Findings are split into issues, items a person has to review, and optional AAA recommendations.

An automated check finds only part of the accessibility problems. The skill tells Claude to say so, to never present items for review as errors, and to hand the checks that only a person can do to you.

## What you need

- Claude Code.
- Node.js and [Playwright](https://playwright.dev) with its Chromium in the project you check. The plugin does not install them. If they are missing, Claude asks you first; the install is:

```bash
npm install --save-dev playwright
npx playwright install chromium
```

## Install

```bash
claude plugin marketplace add KonstantinBeregovoy/plain-a11y
claude plugin install plain-a11y@plain-a11y
```

## Use

Ask Claude, for example: “Check the accessibility of http://localhost:5173/ and fix what you find.” You can also run the skill as `/plain-a11y:check-accessibility`.

## What it runs, and what it sends

- `skills/check-accessibility/scripts/check.mjs` opens the addresses you or Claude give in headless Chromium from your project's Playwright, puts `plain-a11y-check.js` on each page, runs the checks and prints the result as JSON. It opens no other address, installs nothing and downloads nothing.
- `skills/check-accessibility/scripts/plain-a11y-check.js` is the check: axe-core and Plain A11y's checks and dictionary, built in one readable file from the extension's sources (`src/skill/entry.ts`, `npm run build:skill`).
- Nothing is sent anywhere by the plugin. The pages themselves load what they always load. Claude reads the result as it reads any command output.

## Licence

MIT, see `LICENSE`. axe-core is included under the Mozilla Public License 2.0, see `THIRD_PARTY_NOTICES.md` and `licenses/axe-core-MPL-2.0.txt`.
