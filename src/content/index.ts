import axe from 'axe-core';
import {
  errorMessage,
  hasType,
  isHighlightRequest,
  type CheckResponse,
  type HighlightResponse,
  type PingResponse,
} from '../report/messages';
import { buildCheckResult } from '../report/violations';
import { AAA_BLOCK_RULE_IDS, AXE_RUN_OPTIONS } from './axeOptions';
import { focusLossItem, watchFocus } from './focusWatch';
import { createHighlighter } from './highlight';
import { resetMotionState } from './motion';
import { OWN_RULES_SPEC, resetFocusStyles } from './ownRules';

declare global {
  interface Window {
    __plainA11yReady?: boolean;
  }
}

export default defineContentScript({
  registration: 'runtime',
  matches: [],
  main() {
    // The script is injected on every check, but one listener is enough.
    if (window.__plainA11yReady) return;
    window.__plainA11yReady = true;

    // Our own review-only rules (TASK-28), added once, like the listener.
    axe.configure(OWN_RULES_SPEC);

    const highlighter = createHighlighter(document);

    // Lost focus (TASK-38) is watched from the first check until the page is reloaded.
    const focusWatch = watchFocus(window);

    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (hasType(message, 'ping')) {
        const response: PingResponse = { ok: true };
        sendResponse(response);
        return false;
      }
      if (hasType(message, 'run-axe')) {
        // The focus check reads the style sheets once per check, as they are now.
        resetFocusStyles();
        // The motion check (TASK-41) reads the animations and the style sheets once per check too.
        resetMotionState();
        axe
          .run(document, AXE_RUN_OPTIONS)
          .then((results) => {
            // items: issues; review: cases axe could not decide on its own;
            // aaa: optional recommendations beyond the AA level.
            const result = buildCheckResult(results, AAA_BLOCK_RULE_IDS);
            const lost = focusLossItem(focusWatch.losses(), location.href);
            const response: CheckResponse = {
              ok: true,
              url: location.href,
              ...result,
              review: lost === null ? result.review : [...result.review, lost],
              focusWatchSince: focusWatch.since,
            };
            sendResponse(response);
          })
          .catch((error: unknown) => {
            const response: CheckResponse = {
              ok: false,
              error: errorMessage(error),
            };
            sendResponse(response);
          });
        return true;
      }
      if (isHighlightRequest(message)) {
        const response: HighlightResponse = {
          ok: true,
          ...highlighter.show(message.targets),
        };
        sendResponse(response);
        return false;
      }
      if (hasType(message, 'clear-highlight')) {
        highlighter.clear();
        const response: HighlightResponse = { ok: true, found: 0 };
        sendResponse(response);
        return false;
      }
      return false;
    });
  },
});
