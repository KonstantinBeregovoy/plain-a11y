# TASK-41: Motion that ignores reduced motion

Goal: an own check for WCAG 2.3.3 (Animation from Interactions, level AAA). Some people turn on “reduce motion” in their system because movement on screen makes them dizzy or sick, or pulls their attention away. A page can follow that setting with the CSS media feature `prefers-reduced-motion`. The check finds parts of the page that keep moving while the page has no rule for that setting. The criterion is AAA, so the findings go to the “AAA recommendations” block, not to the issues and not to the manual review. Part of release 0.2.6 (`docs/ROADMAP.md`).

Approved by the owner as part of release 0.2.6 on 18 December 2026.

## What is found
`plain-motion-reduced`, one item, role Design, under “AAA recommendations”, with one element for each part of the page that keeps moving:
- an element (in the page or in an open shadow root) with a CSS animation that is running, repeats without end (`animation-iteration-count: infinite`), and moves something: its keyframes change the position, the size or the shape of the element (`transform`, `translate`, `rotate`, `scale`, `offset-*`, `top`, `right`, `bottom`, `left`, `inset-*`, `margin-*`, `width`, `height`, `inline-size`, `block-size`, `background-position`, `object-position`). An animation on the element's `::before` or `::after` counts for the element;
- and no style sheet the check can read mentions `prefers-reduced-motion`: not in `@media`, not in the `media` of a `<style>` or `<link>` element, not in the condition of an `@import`. One mention anywhere in the page or in its open shadow roots is enough to say “the page handles it” (see question 1). Both ways count: `reduce` (turn the motion off) and `no-preference` (turn it on only for people who did not ask for less).

`plain-motion-styles-unreadable`, one item, role Design, under “AAA recommendations”, with the same moving elements: the check found no mention in the style sheets it can read, but some style sheets come from other addresses and cannot be read (`cssRules` throws), so the rule may be there. It replaces `plain-motion-reduced`: the check says “cannot tell” instead of guessing. Sheets of web font services (a host that starts with `fonts.`) are not counted, as in TASK-34.

Both rules are AAA rules of our own. They are not review-only: an AAA rule that fails is shown in the AAA block, and an unclear AAA result (`incomplete`) is dropped by `buildCheckResult`. So the rules fail (`reviewOnFail` is not set), and their ids are listed as AAA ids next to the AAA rules of axe.

## What is not found, or not counted
- Animations that end: a finite number of repeats, a transition (`CSSTransition`), a finished animation.
- A paused animation (`animation-play-state: paused`) and an element hidden with `visibility: hidden`. An element with `display: none` has no animation at all.
- Animations that do not move anything: color, opacity, shadow, blur, the text cursor. WCAG does not count a change of color, blur or opacity as motion.
- Animations made by a script (`element.animate()`): the script may read the setting with `matchMedia()`, which the check cannot see.
- Motion made by a script with a timer, video, animated images, canvas, and a custom property animated with `@property` (`--angle`) that a `transform` uses.
- Whether the reduced-motion rule really covers the moving element: one mention anywhere is enough (question 1).
- Motion that starts only after an interaction (hover, scroll, a click), which is what 2.3.3 is about in the narrow sense: the check sees only what runs at the moment of the check.
- Frames and closed shadow roots.

## Steps
1. `src/content/motion.ts`: the pure parts (which keyframe properties are motion, which animation is endless motion, whether a condition mentions `prefers-reduced-motion`, the verdict for the page) and the reading of the page: the animations of the document and of every open shadow root (`getAnimations()`), and the style sheets (`styleSheets` and `adoptedStyleSheets`, `@import`, `@media`, `@supports`, `@layer`, `@container`, nested rules). The result is read once per check and kept until the next one.
2. `src/content/ownRules.ts`: the two checks and the two rules at the end of the lists. `excludeHidden: false`, because a decorative spinner is often hidden from screen readers but still moves on screen.
3. `src/content/axeOptions.ts`: `OWN_AAA_RULE_IDS` with the two ids and `AAA_BLOCK_RULE_IDS` (the AAA rules of axe and ours); `src/content/index.ts` passes `AAA_BLOCK_RULE_IDS` to `buildCheckResult` and forgets the motion state before every check. `AAA_RULE_IDS` stays as it is: it switches on axe rules that are off by default, and ours are on already.
4. Dictionary entries for both rules, role Design.
5. Fixture pages: `tests/fixtures/motion.html` (every case above, found and not found, also in a shadow root and on `::before`), `tests/fixtures/motion-handled.html` (the same motion, with the reduced-motion rule written in a way chosen by the address: `@media`, nested in `@layer` and a style rule, `<style media>`, `@import` with a condition, an adopted style sheet, a shadow root), `tests/fixtures/motion-reduce.css`, and `tests/fixtures/motion-remote.html` with `motion-remote.css` (the motion comes from a sheet of another address: the same test server under `localhost`).
6. Unit tests (`tests/motion.test.ts`, the AAA routing in `tests/violations.test.ts`, the own rules test in `tests/caret.test.ts`) and browser tests (`tests/e2e/motion.spec.ts`), also the AAA block of the popup.

## Acceptance criteria
- On `motion.html` there is exactly one AAA item, `plain-motion-reduced`, with `#spinner`, `#dots`, `#slide`, `#decor` and `#shadow-spin` inside `#host`; nothing from this page is in the issues or the review. The popup shows it in the AAA block with the dictionary title.
- On `motion-handled.html` with each way of writing the rule there is no motion item.
- On `motion-remote.html` there is one AAA item, `plain-motion-styles-unreadable`, with the moving elements; with a readable reduced-motion rule on the page, or with the mention in the `media` of the `<link>`, there is none.
- No other fixture page gets a motion item (`caret.html` animates the cursor color and a shadow forever: not motion).
- The check does not change the page: the animations keep running, nothing is paused, no media is emulated.
- The same results in Firefox.
- The permissions are still `activeTab`, `scripting`, `storage`; no network request is added, `preload` stays off.
- `npm run typecheck`, `npm run test`, `npm run build`, `npm run build:firefox` and `npm run test:e2e` pass.

## Do not
Pause, stop or change any animation. Emulate the media feature. Download style sheets. Put a finding into the issues or the manual review. Add a permission or a dependency. Edit `SPEC.md`, `CHANGELOG.md`, `README.md`, `docs/*`, `store/*` or `package.json` (the lead integrates them).

## Known limits
- One mention of `prefers-reduced-motion` anywhere clears every moving element, also when the rule is about something else.
- A page that follows the setting only with a script (`matchMedia()`) is reported.
- An animation that is not running at the moment of the check (it starts on hover or on scroll) is not seen.
- A mention inside a style sheet of another address cannot be read; then the page gets “cannot tell”, unless a readable sheet mentions it.

## Results (18 December 2026)
1. Done as in the steps. `src/content/motion.ts` holds the pure parts (`isMotionProperty`, `animatesMotion`, `isEndlessMotion`, `mentionsReducedMotion`, `motionVerdict`) and the reading of the page (`readReducedMotion`, `readMotionState`, `motionState`, `resetMotionState`). Two rules, as for the focus check: the AAA list shows one item per rule with the title from the dictionary, so “cannot tell” needs its own rule and its own text.
2. Decisions made during the work:
   - Only CSS animations (`CSSAnimation`) count. Transitions end by themselves; a script animation may follow the setting through `matchMedia()`, which the check cannot see.
   - Only animations that move something count. The first look at the fixtures showed why: `caret.html` animates the cursor color and a shadow forever, and these are not motion.
   - The “cannot tell” item points to the moving elements, not to `html` as in TASK-34: here the check knows which elements move, so “Show on page” can show them.
   - Probe in Chromium 156: `document.getAnimations()` leaves out the animations inside shadow roots, and `element.getAnimations()` leaves out those of `::before` and `::after`. So every open shadow root is asked, and an animation of a pseudo-element counts for its element (`KeyframeEffect.target`).
   - axe left out elements with `aria-hidden="true"`: rules skip what is hidden from screen readers by default. The rules set `excludeHidden: false`, and elements with `visibility: hidden` are left out by the check itself (`checkVisibility`).
   - Deviation from the plan: `AAA_RULE_IDS` was not changed. It switches on axe rules that are off by default, and its test checks that every id is an axe rule. The own ids are in `OWN_AAA_RULE_IDS`, and `AAA_BLOCK_RULE_IDS` (both lists) goes to `buildCheckResult`.
   - The own rules test in `tests/caret.test.ts` now says: an own rule is review-only, or it is an AAA rule that fails and has the `wcag2aaa` tag.
3. Tests: 287 Vitest tests pass (10 new: 8 in `tests/motion.test.ts`, 1 in `tests/axeOptions.test.ts`, 1 in `tests/violations.test.ts`). 72 browser tests pass (`npm run test:e2e`; 8 new in `tests/e2e/motion.spec.ts`, also the AAA block of the popup); the motion tests passed 4 runs in a row (`--repeat-each 4`). `typecheck`, `build` and `build:firefox` pass.
4. Mutations (source changed, rebuilt, the motion browser tests and `tests/motion.test.ts` run, file restored). Each one made at least one test fail: hidden elements excluded by axe (1 browser test); finite, paused or script animations counted (1 browser test and 1 Vitest test each); every property counted as motion (2 and 2); shadow roots not asked for animations (2); the `@import` condition not read (1); the media of a `<style>` or `<link>` not read (2); nested and grouping rules not walked (1); unreadable sheets ignored (1 and 1); the AAA routing left out (4); invisible elements counted (1).
5. Firefox Developer Edition 163.0 (temporary install of `.output/firefox-mv3` with a host permission standing in for the click on the icon, driven over WebDriver BiDi by a script outside the repository): 28 of 28 cases as in Chromium: `motion.html` with the same five targets, every way on `motion-handled.html`, `motion-remote.html` with “cannot tell” and its two ways out, and no motion item on the twelve other fixture pages. A content script in Firefox cannot read a sheet from another address either, but it can read the `media` of its `<link>`.
6. Not done here: `SPEC.md` says own checks are review-only; it needs a line for own AAA checks. `CHANGELOG.md`, `README.md`, `docs/*` and `store/*` are left to the lead. No measurement on real pages was made.

## Questions for the owner
1. One mention of `prefers-reduced-motion` anywhere in the readable style sheets is taken as “the page handles reduced motion” for every moving element. Checking that the rule really stops each element would need the cascade worked out (the same problem as in TASK-34). Is the simple version fine?
2. Strictly, 2.3.3 is about motion that an interaction starts. Endless motion that starts by itself is closer to 2.2.2 (Pause, Stop, Hide, level A), which asks for a way to pause it, not for reduced motion. The check uses the 2.3.3 link and the AAA block, as approved. Is that fine, or should endless motion also be a hint for 2.2.2 later?
3. Both items go to Design: someone has to decide what a moving part shows without motion, and developers then switch to it. Should it be Code instead?
