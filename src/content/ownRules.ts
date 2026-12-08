import type { Check, Rule, Spec } from 'axe-core';
import {
  backgroundBehind,
  caretContrastResult,
  isCaretAnimationManual,
  isCaretHidden,
  type BackgroundLayer,
} from './caret';
import { hasPasswordPurpose, hasUsernamePurpose, isPasswordField, isSignInName } from './autocomplete';
import { CONTROL_SELECTOR, hasOtherName, titledSvgs } from './iconName';
import { hintGivenElsewhere, isPlaceholderField, looksLikeHint, ownName } from './placeholder';

/**
 * Our own checks, added to axe as ordinary rules (TASK-28, TASK-30, TASK-32, TASK-33). They are
 * review-only (`reviewOnFail`): a failure goes to “Needs manual review”, never to the issues.
 * The caret checks cannot see whether the page shows focus another way without focusing
 * the field; the icon name check cannot know what a given screen reader announces; the
 * placeholder hint check reads the shape of the text, not its meaning; the autocomplete checks
 * cannot tell a sign-in form from a sign-up form.
 * Ids start with `plain-` so they never clash with axe rules.
 */
export const OWN_RULE_IDS: readonly string[] = [
  'plain-caret-hidden',
  'plain-caret-contrast',
  'plain-caret-animation',
  'plain-svg-title-name',
  'plain-placeholder-label',
  'plain-placeholder-hint',
  'plain-password-autocomplete',
  'plain-username-autocomplete',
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
  {
    id: 'plain-own-name',
    evaluate: (node) => hasOtherName(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The control has a name besides the title inside its SVG icon',
        fail: 'The only name of the control is the title inside an SVG icon without role="img"',
      },
    },
  },
  {
    id: 'plain-own-label',
    evaluate: (node) => ownName(node) !== '',
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The field has a name besides its placeholder',
        fail: 'The only name of the field is its placeholder, which disappears when typing starts',
      },
    },
  },
  {
    id: 'plain-hint-outside-placeholder',
    evaluate: (node) => hintGivenElsewhere(node),
    metadata: {
      impact: 'moderate',
      messages: {
        pass: 'The format is also given in the label or in a linked hint',
        fail: 'The placeholder looks like a format or a rule that is not given anywhere else',
      },
    },
  },
  {
    id: 'plain-password-purpose',
    evaluate: (node) => hasPasswordPurpose(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The password field has autocomplete current-password, new-password or one-time-code',
        fail: 'The password field has no autocomplete current-password, new-password or one-time-code',
      },
    },
  },
  {
    id: 'plain-username-purpose',
    evaluate: (node) => hasUsernamePurpose(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The sign-in name field has autocomplete username',
        fail: 'The field before the password has no autocomplete username',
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
  {
    id: 'plain-svg-title-name',
    selector: CONTROL_SELECTOR,
    matches: (node) => titledSvgs(node).length > 0,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag412'],
    all: ['plain-own-name'],
    metadata: {
      description: 'Finds buttons and links whose only name is the title inside an SVG icon that has no role="img"',
      help: 'A button or link should not be named only by the title inside its icon',
      helpUrl: `${UNDERSTANDING}name-role-value.html`,
    },
  },
  {
    id: 'plain-placeholder-label',
    selector: 'input, textarea',
    matches: isPlaceholderField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag332'],
    all: ['plain-own-label'],
    metadata: {
      description: 'Finds text fields whose only name is the placeholder',
      help: 'A field should have a label that stays visible while typing',
      helpUrl: `${UNDERSTANDING}labels-or-instructions.html`,
    },
  },
  {
    id: 'plain-placeholder-hint',
    selector: 'input, textarea',
    // Fields named only by the placeholder go to plain-placeholder-label, so one field gives one item.
    matches: (node) =>
      isPlaceholderField(node) && ownName(node) !== '' && looksLikeHint(node.getAttribute('placeholder') ?? ''),
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag332'],
    all: ['plain-hint-outside-placeholder'],
    metadata: {
      description: 'Finds placeholders that give a format or a rule which is not in the label or a linked hint',
      help: 'A format or a rule should stay visible while typing',
      helpUrl: `${UNDERSTANDING}labels-or-instructions.html`,
    },
  },
  {
    id: 'plain-password-autocomplete',
    selector: 'input',
    matches: isPasswordField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag21aa', 'wcag135'],
    all: ['plain-password-purpose'],
    metadata: {
      description: 'Finds password fields without autocomplete current-password, new-password or one-time-code',
      help: 'A password field should tell password managers what it is for',
      helpUrl: `${UNDERSTANDING}identify-input-purpose.html`,
    },
  },
  {
    id: 'plain-username-autocomplete',
    selector: 'input',
    matches: isSignInName,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag21aa', 'wcag135'],
    all: ['plain-username-purpose'],
    metadata: {
      description: 'Finds the sign-in name field before a password field without autocomplete username',
      help: 'The sign-in name field should tell password managers it is the user name',
      helpUrl: `${UNDERSTANDING}identify-input-purpose.html`,
    },
  },
];

/** What `axe.configure` gets: our checks and rules, added to the ones axe has. */
export const OWN_RULES_SPEC: Spec = { checks, rules };
