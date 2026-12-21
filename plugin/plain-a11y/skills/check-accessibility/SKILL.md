---
name: check-accessibility
description: Check a web page of the project for accessibility problems with Plain A11y (axe-core plus own checks, explained in plain language), fix what is found in the code and check again. Use when the user asks to check, test or audit accessibility, a11y or WCAG of a page, a component or a site under development, or to fix accessibility problems, and the page can be opened in a browser (a local dev server, a staging address or an HTML file).
license: MIT
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/check.mjs *)
---

# Check accessibility with Plain A11y

This skill runs the checks of the Plain A11y browser extension on a page in headless Chromium:
axe-core 4.14.1 with WCAG 2.2 AA rules, three AAA rules, and Plain A11y's own checks, each
explained in plain language with who it affects, how to fix it and the role that fixes it
(design, content or code). An automated check finds only part of the problems, so never call a
page accessible or compliant because the check found nothing.

## 1. Find the address

- A dev server that is already running: use its address, for example `http://localhost:5173/`.
- No server running: read the scripts in `package.json` and start the dev server in the
  background, or ask the user for the address. Stop the server you started when you are done.
- A plain HTML file: give its path.
- Check the pages, routes or components the user asked about. If they asked about the whole
  site, check a few typical pages (home, a list, a detail page, a form) and say which.

## 2. Run the check

From the root of the user's project (the script uses the project's Playwright):

```bash
node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <address or file> [<address or file> ...]
```

- Exit code 0: every page was checked. Exit code 1: some pages could not be opened, see
  `errors`. Exit code 2: no address, or Playwright or its Chromium is missing.
- If Playwright is missing, tell the user and ask before installing anything. The install is
  `npm install --save-dev playwright` and `npx playwright install chromium`.
- The script installs nothing, downloads nothing and sends nothing. It opens only the
  addresses given, puts the check file on the page and prints JSON.
- Pages behind a login, and states that appear only after a click (an open menu, a dialog, a
  form with errors), are not reached. Say so, and ask the user for a page or route that shows
  that state, if it matters.

## 3. Read the result

The output is `{ "tool": "Plain A11y", "results": [...], "errors": [...] }`, one result per
page. Each result has `page`, `checkedAt`, `note` and three lists of findings:

| List | What it is | What to do |
| --- | --- | --- |
| `issues` | Problems the check is sure about, with `severity` (`critical`, `serious`, `minor`) | Fix them, most severe first |
| `review` | Cases the check could not decide; a person has to look | Look at each one. Fix it when it is clearly wrong; otherwise list it for the user as "needs a person to check". Never call these errors |
| `aaa` | Optional AAA recommendations, beyond the AA level | Mention them as optional; fix only when the user wants AAA |

Each finding has `rule`, `title`, `role`, `whoIsAffected`, `howToFix`, `wcag` (criteria such as
`"1.4.3"`, `[]` for a best practice), `helpUrl`, `elements` (how many), `selectors` (CSS
selectors; an array inside the list is a path through shadow roots) and `html` (the start of the
markup of the first elements). Rule ids that start with `plain-` are Plain A11y's own checks.

## 4. Find the place in the code

- Search the source for distinctive parts of `html`: text, `id`, `class`, `name`, `href`,
  `src`. The markup is the rendered page, so the source is often a component or a template.
- Fix the source, not the built output.
- One wrong component usually explains many elements: fix the component once.

## 5. Fix

- Prefer native HTML: a real `<button>`, `<a href>`, `<label for>`, headings in order,
  `alt` on images. Add ARIA only when native HTML cannot do it.
- Never silence a finding instead of fixing it: no `aria-hidden` on content people need, no
  `role="presentation"` on things that work, no removing focus styles, no `tabindex` above 0.
- Text alternatives and labels must say what the element means here. If you cannot know it
  (an image of a product, a chart), ask the user or leave a clear TODO and say so.
- `role: design` findings (colors, sizes, focus styles) can change the look. Make the smallest
  change that passes, using the project's design tokens when there are any, and tell the user
  what changed; ask first when it changes the brand colors.

## 6. Check again

Run the same command on the same pages after the fixes. Compare: what was fixed, what is new,
what is still there. Repeat until the issues you were asked to fix are gone.

## 7. Report to the user

- The pages checked, and the numbers: issues by severity, items to review, AAA recommendations.
- What you fixed and where (files), what is left and why.
- The `review` items you did not decide, as questions for a person.
- The checks only a person can do (below). If you have a browser tool that can press keys on
  the page, you can try the keyboard checks yourself and say what you saw; the rest stays with
  the user.
- Always repeat that the automated check covers only part of the requirements.

## What a person checks by hand

1. **Everything works with the keyboard alone** (2.1.1, code). Put the mouse away. Press Tab to
   move through the page, and Enter or Space to use links, buttons, menus and fields. Each of
   them should be reachable and work.
2. **Keyboard focus moves in reading order and stays visible** (2.4.3, 2.4.7, code). While you
   press Tab, focus should go through the page in the order you read it, and you should always
   see where it is.
3. **Nothing traps the keyboard** (2.1.2, code). Open menus, dialogs and embedded players with
   the keyboard, then leave them again with Tab or Escape.
4. **Sticky parts do not cover the focused element** (2.4.11, design). Sticky headers, cookie
   banners and chat buttons should not hide the element that has focus.
5. **Image descriptions say what the image means here** (1.1.1, content). The automatic check
   sees that a description exists, not whether it fits. Read each one: does it give the same
   information as the image in this place? A purely decorative image should have an empty
   description.
6. **Headings and link texts make sense on their own** (2.4.4, 2.4.6, content). Read only the
   headings, then only the link texts. Each one should say what follows or where it leads.
7. **Forms say what to enter and what went wrong** (3.3.1, 3.3.2, 3.3.3, content). Fill in a
   form with mistakes and send it. Each error should say in words what is wrong and how to fix
   it, next to its field, not only by color.
8. **The page works when zoomed in** (1.4.4, 1.4.10, design). Zoom the page to 200%, then make
   the window narrow, about 320 pixels. Nothing should be cut off, and you should not need to
   scroll sideways to read.
9. **Video has captions and audio has a text version** (1.2.1, 1.2.2, content). Turn on the
   captions of each video and check that they match what is said. Audio alone needs a text
   version.
