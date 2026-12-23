# Post about version 0.2.6 and the Claude Code plugin (plan)

Goal: one LinkedIn post that shows what the owner made: version 0.2.6 of the extension and the plugin that runs the same checks in Claude Code. The owner reads the text and publishes it.

Status: ideas, written on 23 December 2026. No text yet. Made in a chat of its own. The rules page (`tasks/TASK-47.md`) is a separate task; the post does not wait for it.

## Angles to choose from
1. **The same checks at two moments (recommended).** The extension is for a designer, an editor or a tester who looks at a finished page. The plugin is for a developer while the page is being built. One set of 110 rules, one plain-language text for each, two places.
2. **What automation cannot tell.** Version 0.2.6 has “Check by hand”: 9 things no automated check can judge, with how to check each. An accessibility tool that says what it does not know.
3. **Four small problems in forms and motion.** A password field that does not allow pasting, an error message that is not connected to its field, a field that is hard to tell apart from the page, motion that ignores the reduced motion setting. Useful even to people who never install anything.

One post, one angle. The other two can be posts of their own later.

## Facts for the text
Check each one again before publishing.

| Fact | Source |
| --- | --- |
| 0.2.6 is in the Chrome Web Store and on addons.mozilla.org since 21 December 2026 | the store pages, the release `v0.2.6` |
| 110 rules in plain language; 16 of them are own checks (14 ask for a manual review, 2 are AAA recommendations) | `README.md`, `tests/dictionary.test.ts` |
| New in 0.2.6: the four checks above, CSV and JSON files, one finding as a ticket, “Check by hand” | `CHANGELOG.md` |
| Three permissions, nothing is sent anywhere, free, MIT | `PRIVACY.md`, `LICENSE` |
| The plugin finds the same rules, with the same number of elements, as the extension on all 18 test pages | `tests/e2e/skill.spec.ts` |
| The plugin opens pages in headless Chromium with the Playwright of the user's project; it installs and downloads nothing | `plugin/plain-a11y/README.md` |
| Install: `claude plugin marketplace add KonstantinBeregovoy/plain-a11y`, then `claude plugin install plain-a11y@plain-a11y` | tried on 21 December 2026 in an empty configuration |

## What the post must not say
- That the plugin is in the Anthropic directory, or approved or verified by Anthropic. It installs from GitHub; the request for Verified status had no answer when this was written.
- That it makes a site accessible, or that no findings means an accessible page.
- Numbers of users, ratings or time saved: there are none.
- That the plugin was used on real projects, until it was. So far only the script was run, on the test pages, the website of the extension and the portfolio.
- That Firefox for Android was checked on a phone, until the owner does it.

## Steps
1. The owner chooses the angle and sends links to the posts about Plain A11y that are already on LinkedIn, so that nothing is repeated.
2. Before the text: a real run of the plugin in Claude Code on a project of the owner. It gives the post a true example (what it found, what Claude fixed) and a screenshot. Without it the post stays with what the tests show.
3. The text in English and Russian, with the skill `linkedin-post-from-draft` when the chat has it: a fact check, the post, the first comment with the links.
4. A picture: a real screenshot of the extension or of the plugin at work. No drawn interface.
5. The owner reads, corrects and publishes. The agent publishes nothing.
6. After it is out: write the address of the post here.

## Links for the first comment
- https://a11y-ext.bereg.dev/ (the section for developers: `/#claude-code`)
- https://chromewebstore.google.com/detail/plain-a11y/cnldihaficjignkhpgodanceilllbjfb
- https://addons.mozilla.org/en-US/firefox/addon/plain-a11y/
- https://github.com/KonstantinBeregovoy/plain-a11y

## Questions for the owner
1. Which angle: 1, 2 or 3?
2. Is there a project of yours on which to try the plugin first?
3. The links to the posts that are already published.
