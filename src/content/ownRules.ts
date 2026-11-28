import type { Check, Rule, Spec } from 'axe-core';
import {
  backgroundBehind,
  caretContrastResult,
  isCaretAnimationManual,
  isCaretHidden,
  type BackgroundLayer,
} from './caret';

/**
 * Our own checks, added to axe as ordinary rules (TASK-28). They are review-only
 * (`reviewOnFail`): a failure goes to “Needs manual review”, never to the issues,
 * because the page may show focus another way that we cannot see without focusing
 * the field. Ids start with `plain-` so they never clash with axe rules.
 */
export const OWN_RULE_IDS: readonly string[] = [
  'plain-caret-hidden',
  'plain-caret-contrast',
  'plain-caret-animation',
];

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/** Fields where a person types and sees a caret: text inputs, text areas, editable regions. */
export function isTextField(node: Element): boolean {
  if (node instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(node.type) && !node.disabled;
  }
  if (node instanceof HTMLTextAreaElement) return !node.disabled;
  if (node instanceof HTMLElement && node.isContentEditable) {
    // Only the root of an editable region, not every element inside it.
    const parent = node.parentElement;
    return !(parent instanceof HTMLElement && parent.isContentEditable);
  }
  return false;
}

function style(node: Element): CSSStyleDeclaration {
  return window.getComputedStyle(node);
}

function backgroundLayers(node: Element): BackgroundLayer[] {
  const layers: BackgroundLayer[] = [];
  for (let current: Element | null = node; current !== null; current = current.parentElement) {
    const computed = style(current);
    layers.push({
      backgroundColor: computed.backgroundColor,
      backgroundImage: computed.backgroundImage,
    });
  }
  return layers;
}

const SELECTOR = 'input, textarea, [contenteditable]';

const checks: Check[] = [
  {
    id: 'plain-caret-visible',
    evaluate: (node) => !isCaretHidden(style(node).caretColor),
    metadata: {
      impact: 'serious',
      messages: { pass: 'The caret is visible', fail: 'The caret is transparent' },
    },
  },
  {
    id: 'plain-caret-contrast',
    evaluate: (node) => {
      const computed = style(node);
      return caretContrastResult(computed.caretColor, computed.color, backgroundBehind(backgroundLayers(node)));
    },
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The caret has the text color or enough contrast',
        fail: 'The caret has its own color with a contrast below 3:1',
        incomplete: 'The background behind the caret could not be worked out',
      },
    },
  },
  {
    id: 'plain-caret-blinking',
    evaluate: (node) => !isCaretAnimationManual(style(node).getPropertyValue('caret-animation')),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The browser blinks the caret',
        fail: 'The page turns off the browser caret blinking (caret-animation: manual)',
      },
    },
  },
];

const UNDERSTANDING = 'https://www.w3.org/WAI/WCAG22/Understanding/';

const rules: Rule[] = [
  {
    id: 'plain-caret-hidden',
    selector: SELECTOR,
    matches: isTextField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2aa', 'wcag1411'],
    all: ['plain-caret-visible'],
    metadata: {
      description: 'Ensures the caret of a text field is not made transparent',
      help: 'The caret of a text field must be visible',
      helpUrl: `${UNDERSTANDING}non-text-contrast.html`,
    },
  },
  {
    id: 'plain-caret-contrast',
    selector: SELECTOR,
    matches: isTextField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2aa', 'wcag1411'],
    all: ['plain-caret-contrast'],
    metadata: {
      description: 'Ensures a caret with its own color has a contrast of at least 3:1 with the field background',
      help: 'A caret with its own color must stand out from the field background',
      helpUrl: `${UNDERSTANDING}non-text-contrast.html`,
    },
  },
  {
    id: 'plain-caret-animation',
    selector: SELECTOR,
    matches: isTextField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag231'],
    all: ['plain-caret-blinking'],
    metadata: {
      description: 'Finds text fields where the page animates the caret itself',
      help: 'A caret animated by the page must not flash fast',
      helpUrl: `${UNDERSTANDING}three-flashes-or-below-threshold.html`,
    },
  },
];

/** What `axe.configure` gets: our checks and rules, added to the ones axe has. */
export const OWN_RULES_SPEC: Spec = { checks, rules };
