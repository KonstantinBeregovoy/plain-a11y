# Chrome Web Store listing

## Name

Plain A11y

## Short description (up to 132 characters)

Check a page for accessibility problems in plain language: what is wrong, who it affects, how to fix it and who should do it.

Note: the store takes this summary from `description` in the manifest (`wxt.config.ts`), not from this file. At the first release (0.1.0) the manifest had a different, shorter text; from 0.2.0 the two are the same, and a test in `tests/package.test.ts` fails if they differ.

## Full description

Plain A11y checks the open page for accessibility problems and explains them in plain language, without WCAG jargon. The extension is made for designers, content editors, PMs and QA people.

What you get:
- A list of problems grouped by severity: critical, serious, minor.
- For every problem: what is wrong, who it affects and how to fix it.
- The role that should handle the task: design, content or code. The list can be filtered by role.
- Highlighting of the problem element right on the page.
- The result stays when you close the window and open it again on the same page, until the page changes. Press “Check page” to check again.
- Check the same page again, also after a reload, and see what changed since the previous check: what was fixed, what is new and what is still there. The copied report shows the same.
- The extension icon shows the number of elements with issues after a check, or a yellow mark when only items for a manual review or AAA recommendations are left (nothing when nothing is found).
- Three separate groups: issues, items that need a manual review, and optional AAA recommendations.
- A Markdown report with checkboxes in one click: paste it into a ticket. Or save the result as a CSV or JSON file, or copy one finding as a ticket of its own.
- A short list of what to check by hand, such as the keyboard, zoom and captions, with how to do it and who should. Tick items off as you go.
- A “Learn more” link on every problem. It opens the rule on our website in a new tab, only when you press it.

Privacy: the check runs entirely in your browser. The extension collects nothing, sends nothing and loads nothing from the network. It asks only for the activeTab, scripting and storage permissions, with no access to all sites.

Important: automated checking finds only part of the accessibility problems. It does not judge the meaning of texts, how understandable forms are or how the keyboard flow works, so it does not replace checking by a person. If no problems are found, that does not mean the page is accessible. The check itself is performed by the axe-core engine, plus a few checks of our own for what axe does not look at, such as a text cursor that a page makes hard to see, keyboard focus that a page hides, keyboard focus that gets lost when the element you were on disappears (watched from the first check until the page is reloaded), a button or link named only by the title inside its icon, a form field labelled only by the hint text inside it, a password field that password managers cannot fill or that does not allow pasting, an email or phone field that the browser is not told to fill in, a field left without a name because it shares a label with another one, an error message that is not connected to its field, a form field that is hard to tell apart from the page, keyboard focus or a field edge that disappears in a contrast theme, or endless motion that ignores the reduced motion setting. Our own checks only ever ask for a manual review, or give an AAA recommendation.

The interface and the dictionary are in English only for now.

## Single purpose

Check the open tab for accessibility problems and show the result in plain language, split by role.

## Permission justification

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Gives access to the current tab only after the user clicks the extension icon, so that exactly this tab is checked. There is no permanent access to sites. |
| `scripting` | Injects the axe-core check script and the element highlight script into the current tab. It is the only way to run the check inside the page. |
| `storage` | Stores two choices locally so that they are restored the next time: the selected role filter and whether the AAA block is shown. It also keeps the last result of a tab in the memory of the browser (`storage.session`, never written to disk by the extension) so that the window shows it again; it is removed when the tab loads another page or is closed. In the same memory it keeps the last check of a tab until the tab is closed, so that the next check of the same page can show what changed, and the ticks of the “Check by hand” list of a tab until the tab is closed. Nothing is sent anywhere. |

Host access (`host_permissions`) is not requested. There is no remotely loaded code: all code is in the package.

## Data disclosure for the store form

- The extension does not collect or transmit user data.
- Data is not sold or shared with third parties.
- Data is not used for purposes unrelated to the single purpose of the extension.
- Privacy policy: https://a11y-ext.bereg.dev/privacy (the same text as `PRIVACY.md`).
- Contact for the store form: contact@bereg.dev.

## Graphics

- Icons 16, 48 and 128 px: `src/public/icon/`, generated by `npm run icons` from `scripts/icon.svg`. The icon is the letters AA (the WCAG conformance level the extension targets) in the paper and ink colors of the author’s posts on bereg.dev: tile `#f2eee3`, letters `#17181a` (contrast 15.3:1). It stays readable at 16 px on light and dark toolbars. It deliberately has no check mark: a check mark would suggest “passed”, and the extension says that an empty result does not mean a page is accessible.
- Screenshots 1280×800, 24-bit PNG without transparency, in `store/screenshots/`. They are real: the built extension runs in Chromium against the fictional demo shop in `store/demo/`, and the popup and the page are photographed as they are. Only the frame around them (headline, window, ticket) is drawn, in the colors and fonts of the website (the “Engineering Blueprint” theme of bereg.dev). The store accepts up to 5 screenshots, so upload these five, in this order:
  1. `02-grouped-by-severity-and-role.png`: problems grouped by severity and by role.
  2. `03-plain-language-explanation.png`: what is wrong, who it affects, how to fix it.
  3. `04-show-problem-on-page.png`: the problem outlined on the page.
  4. `05-filter-by-role.png`: only the designer’s tasks.
  5. `06-copy-report-for-a-ticket.png`: the Markdown report pasted into a ticket.

  The other three are for the website and for promotion: `01-check-any-page.png` (before the check), `07-honest-about-limits.png` (an empty result still reminds about the limits of automation) and `08-dark-theme.png`.
- To regenerate them after a change: `npm run build`, then `node scripts/make-screenshots.cjs`. The script needs Playwright, which is not a dependency of the project; the steps are in the header of the script.
- A short demo (GIF or video): checking a page, highlighting an element, copying the report.
