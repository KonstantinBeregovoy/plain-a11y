import axe from 'axe-core';
import { AAA_BLOCK_RULE_IDS, AXE_RUN_OPTIONS } from '../content/axeOptions';
import { focusLossItem, watchFocus } from '../content/focusWatch';
import { resetMotionState } from '../content/motion';
import { OWN_RULES_SPEC, resetFocusStyles } from '../content/ownRules';
import { buildCheckResult } from '../report/violations';
import { skillResult, type SkillPageResult } from './result';

/** What the file puts on the page: one function that runs the checks of the extension. */
export interface PlainA11yApi {
  check(): Promise<SkillPageResult>;
}

declare global {
  interface Window {
    plainA11y?: PlainA11yApi;
  }
}

// The file can be put on a page more than once: the first copy stays.
if (window.plainA11y === undefined) {
  // Our own checks, added once, as the content script of the extension does.
  axe.configure(OWN_RULES_SPEC);
  // Lost focus is watched from the moment the file is on the page.
  const focusWatch = watchFocus(window);

  window.plainA11y = {
    async check() {
      // The same steps as a check in the extension (src/content/index.ts).
      resetFocusStyles();
      resetMotionState();
      const results = await axe.run(document, AXE_RUN_OPTIONS);
      const result = buildCheckResult(results, AAA_BLOCK_RULE_IDS);
      const lost = focusLossItem(focusWatch.losses(), location.href);
      return skillResult({
        url: location.href,
        checkedAt: new Date(),
        result: {
          ...result,
          review: lost === null ? result.review : [...result.review, lost],
        },
        raw: results,
        aaaRuleIds: AAA_BLOCK_RULE_IDS,
      });
    },
  };
}
