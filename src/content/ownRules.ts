import type { Check, Rule, Spec } from 'axe-core';
import {
  animatesCaretColor,
  backgroundBehind,
  caretContrastResult,
  isCaretAlwaysHidden,
  type BackgroundLayer,
  type Keyframe,
  type Rgba,
} from './caret';
import { hasPasswordPurpose, hasUsernamePurpose, isPasswordField, isSignInName } from './autocomplete';
import {
  FOCUSABLE_SELECTOR,
  focusSignMissing,
  isKeyboardFocusable,
  openShadowRoots,
  readFocusStyles,
  type FocusStyles,
} from './focusStyle';
import { CONTROL_SELECTOR, hasOtherName, titledSvgs } from './iconName';
import { isSignInSecretField, pasteBlocker } from './paste';
import { hintGivenElsewhere, isPlaceholderField, looksLikeHint, ownName } from './placeholder';
import { ERROR_FIELD_SELECTOR, isInvalidField, linkedErrorText } from './errorLink';
import { motionState } from './motion';

/**
 * Our own checks, added to axe as ordinary rules (TASK-28, TASK-30, TASK-32, TASK-33, TASK-34, TASK-35,
 * TASK-39, TASK-40, TASK-41). They are review-only (`reviewOnFail`): a failure goes to “Needs manual
 * review”, never to the issues.
 * The motion checks (TASK-41) are AAA rules instead: they fail, and `OWN_AAA_RULE_IDS` sends them
 * to the “AAA recommendations” block.
 * The caret checks cannot see whether the page shows focus another way without focusing
 * the field; the icon name check cannot know what a given screen reader announces; the
 * placeholder hint check reads the shape of the text, not its meaning; the autocomplete checks
 * cannot tell a sign-in form from a sign-up form; the focus checks read only the style sheets the
 * browser lets a script read, and never move focus; the paste check reads inline `onpaste`
 * attributes as text and cannot see listeners added by a script; the error check cannot tell an
 * error text from a hint, and does not see an error that is only announced or only near the field.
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
  'plain-focus-outline-removed',
  'plain-focus-styles-unreadable',
  'plain-paste-blocked',
  'plain-error-not-linked',
  'plain-motion-reduced',
  'plain-motion-styles-unreadable',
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

let canvasContext: CanvasRenderingContext2D | null | undefined;

/**
 * Reads any color the browser knows as sRGB by drawing it on a 1×1 canvas that never
 * enters the page. Null for a value that is not a color or when there is no canvas.
 */
function canvasColor(value: string): Rgba | null {
  if (!CSS.supports('color', value)) return null;
  if (canvasContext === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    canvasContext = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (canvasContext === null) return null;
  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = value;
  canvasContext.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvasContext.getImageData(0, 0, 1, 1).data;
  if (r === undefined || g === undefined || b === undefined || a === undefined) return null;
  return { r, g, b, a: a / 255 };
}

/** The keyframes of every running animation of an element, also from style sheets of other addresses. */
function runningKeyframes(node: Element): Keyframe[][] {
  return node
    .getAnimations()
    .flatMap((animation) => (animation.effect instanceof KeyframeEffect ? [animation.effect.getKeyframes()] : []));
}

const SELECTOR = 'input, textarea, [contenteditable]';

/** The focus styles of each document and shadow root, read once per check. */
let focusStyles = new Map<Document | ShadowRoot, FocusStyles>();

/** Forgets the focus styles read in the last check: the page may have changed since. */
export function resetFocusStyles(): void {
  focusStyles = new Map();
}

function focusStylesOf(root: Document | ShadowRoot): FocusStyles {
  let styles = focusStyles.get(root);
  if (styles === undefined) {
    styles = readFocusStyles(root);
    focusStyles.set(root, styles);
  }
  return styles;
}

function focusStylesFor(node: Element): FocusStyles {
  const root = node.getRootNode();
  return focusStylesOf(root instanceof ShadowRoot ? root : node.ownerDocument);
}

/** Style sheets of the page and of its open shadow roots that could not be read. */
function unreadableSheets(): number {
  return [document, ...openShadowRoots(document)].reduce((sum, root) => sum + focusStylesOf(root).unreadable, 0);
}

const checks: Check[] = [
  {
    id: 'plain-caret-visible',
    evaluate: (node) => !isCaretAlwaysHidden(style(node).caretColor, runningKeyframes(node)),
    metadata: {
      impact: 'serious',
      messages: { pass: 'The caret is visible', fail: 'The caret is transparent' },
    },
  },
  {
    id: 'plain-caret-contrast',
    evaluate: (node) => {
      const computed = style(node);
      return caretContrastResult(
        computed.caretColor,
        computed.color,
        backgroundBehind(backgroundLayers(node), canvasColor),
        canvasColor,
      );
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
    id: 'plain-caret-still',
    evaluate: (node) => !animatesCaretColor(runningKeyframes(node)),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The page does not animate the caret color',
        fail: 'The page animates the caret color itself',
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
  {
    id: 'plain-focus-sign',
    evaluate: (node) => !focusSignMissing(node, focusStylesFor(node)),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The outline is kept on focus, or a focus rule draws another sign',
        fail: 'The page takes the outline away on focus and no focus rule draws another sign',
      },
    },
  },
  {
    id: 'plain-focus-styles-read',
    evaluate: () => false,
    metadata: {
      impact: 'moderate',
      messages: {
        pass: 'Every style sheet of the page could be read',
        fail: 'Style sheets from other addresses could not be read, so their focus styles are not checked',
      },
    },
  },
  {
    id: 'plain-paste-allowed',
    evaluate: (node) => pasteBlocker(node) === null,
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'No onpaste attribute on the field or around it cancels pasting',
        fail: 'An onpaste attribute on the field or around it cancels pasting',
      },
    },
  },
  {
    id: 'plain-motion-handled',
    evaluate: () => motionState().verdict === 'handled',
    metadata: {
      impact: 'moderate',
      messages: {
        pass: 'A style sheet of the page has a rule for reduced motion',
        fail: 'The element keeps moving and no style sheet of the page has a rule for reduced motion',
      },
    },
  },
  {
    id: 'plain-error-linked',
    evaluate: (node) => linkedErrorText(node) !== '',
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The field marked invalid has a visible error text linked with aria-describedby or aria-errormessage',
        fail: 'The field is marked invalid, but no visible error text is linked to it',
      },
    },
  },
  {
    id: 'plain-motion-styles-read',
    evaluate: () => false,
    metadata: {
      impact: 'moderate',
      messages: {
        pass: 'Every style sheet of the page could be read',
        fail: 'The element keeps moving, and style sheets from other addresses could not be read for a rule for reduced motion',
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
    tags: ['plain-a11y', 'best-practice'],
    all: ['plain-caret-still'],
    metadata: {
      description: 'Finds text fields where the page animates the caret color itself',
      help: 'A caret animated by the page ignores the system setting for cursor blinking',
      helpUrl: `${UNDERSTANDING}pause-stop-hide.html`,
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
  {
    id: 'plain-focus-outline-removed',
    selector: FOCUSABLE_SELECTOR,
    matches: isKeyboardFocusable,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2aa', 'wcag247'],
    all: ['plain-focus-sign'],
    metadata: {
      description: 'Finds focusable elements whose focus outline the page takes away without drawing another sign',
      help: 'Keyboard focus should stay visible',
      helpUrl: `${UNDERSTANDING}focus-visible.html`,
    },
  },
  {
    id: 'plain-focus-styles-unreadable',
    selector: 'html',
    matches: () => unreadableSheets() > 0,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2aa', 'wcag247'],
    all: ['plain-focus-styles-read'],
    metadata: {
      description: 'Says when style sheets from other addresses could not be read for the focus check',
      help: 'Focus styles from other addresses could not be checked',
      helpUrl: `${UNDERSTANDING}focus-visible.html`,
    },
  },
  {
    id: 'plain-paste-blocked',
    selector: 'input',
    matches: isSignInSecretField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag22aa', 'wcag338'],
    all: ['plain-paste-allowed'],
    metadata: {
      description: 'Finds password and one-time code fields where an onpaste attribute cancels pasting',
      help: 'People should be able to paste a password or a one-time code',
      helpUrl: `${UNDERSTANDING}accessible-authentication-minimum.html`,
    },
  },
  {
    id: 'plain-error-not-linked',
    selector: ERROR_FIELD_SELECTOR,
    matches: isInvalidField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag331'],
    all: ['plain-error-linked'],
    metadata: {
      description: 'Finds fields marked invalid that have no visible error text linked to them',
      help: 'A field marked invalid should have its error text linked to it',
      helpUrl: `${UNDERSTANDING}error-identification.html`,
    },
  },
  {
    id: 'plain-motion-reduced',
    selector: '*',
    matches: (node) => motionState().moving.has(node) && motionState().verdict !== 'unknown',
    // A decorative spinner is often hidden from screen readers, but it still moves on screen.
    excludeHidden: false,
    tags: ['plain-a11y', 'wcag2aaa', 'wcag233'],
    all: ['plain-motion-handled'],
    metadata: {
      description: 'Finds elements that keep moving while the page has no rule for reduced motion',
      help: 'Endless motion should stop or calm down when a person asks for reduced motion',
      helpUrl: `${UNDERSTANDING}animation-from-interactions.html`,
    },
  },
  {
    id: 'plain-motion-styles-unreadable',
    selector: '*',
    matches: (node) => motionState().moving.has(node) && motionState().verdict === 'unknown',
    excludeHidden: false,
    tags: ['plain-a11y', 'wcag2aaa', 'wcag233'],
    all: ['plain-motion-styles-read'],
    metadata: {
      description: 'Says when style sheets from other addresses could not be read for the reduced motion check',
      help: 'Whether endless motion stops for reduced motion could not be checked',
      helpUrl: `${UNDERSTANDING}animation-from-interactions.html`,
    },
  },
];

/** What `axe.configure` gets: our checks and rules, added to the ones axe has. */
export const OWN_RULES_SPEC: Spec = { checks, rules };
