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
import {
  hasContactPurpose,
  hasPasswordPurpose,
  hasUsernamePurpose,
  isContactField,
  isPasswordField,
  isSignInName,
} from './autocomplete';
import { hasNameOfItsOwn, isSharedLabelField } from './sharedLabel';
import {
  FOCUSABLE_SELECTOR,
  focusSignLostInForcedColors,
  focusSignMissing,
  hasForcedLine,
  isKeyboardFocusable,
  keepsOwnColors,
  openShadowRoots,
  readFocusStyles,
  type FocusStyles,
} from './focusStyle';
import { CONTROL_SELECTOR, hasOtherName, titledSvgs } from './iconName';
import { isSignInSecretField, pasteBlocker } from './paste';
import {
  coversField,
  fieldFrameResult,
  hasLine,
  isFrame,
  isSqueezed,
  type Box,
  type EdgeLevel,
  type FieldLook,
} from './fieldBorder';
import { hintGivenElsewhere, isPlaceholderField, looksLikeHint, ownName } from './placeholder';
import { ERROR_FIELD_SELECTOR, isInvalidField, linkedErrorText } from './errorLink';
import { motionState } from './motion';

/**
 * Our own checks, added to axe as ordinary rules (TASK-28, TASK-30, TASK-32, TASK-33, TASK-34, TASK-35,
 * TASK-39, TASK-40, TASK-41, TASK-42, TASK-49,
 * TASK-50). They are review-only (`reviewOnFail`): a failure goes to “Needs
 * manual review”, never to the issues.
 * The motion checks (TASK-41) are AAA rules instead: they fail, and `OWN_AAA_RULE_IDS` sends them
 * to the “AAA recommendations” block.
 * The caret checks cannot see whether the page shows focus another way without focusing
 * the field; the icon name check cannot know what a given screen reader announces; the
 * placeholder hint check reads the shape of the text, not its meaning; the autocomplete checks
 * cannot tell a sign-in form from a sign-up form, or the person's own email or phone from someone
 * else's; the focus checks read only the style sheets the
 * browser lets a script read, and never move focus; the paste check reads inline `onpaste`
 * attributes as text and cannot see listeners added by a script; the error check cannot tell an
 * error text from a hint, and does not see an error that is only announced or only near the field;
 * the field edge check sees a field and the wrappers close around it as they are, against the
 * backgrounds of their parents; the forced colors checks work out what would be left from the styles,
 * because a page cannot switch forced colors on.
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
  'plain-field-border-contrast',
  'plain-focus-forced-colors',
  'plain-field-forced-colors',
  'plain-contact-autocomplete',
  'plain-shared-label',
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
    id: 'plain-contact-purpose',
    evaluate: (node) => hasContactPurpose(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The email or telephone field has an autocomplete word',
        fail: 'The email or telephone field has no autocomplete word',
      },
    },
  },
  {
    id: 'plain-shared-label-name',
    evaluate: (node) => hasNameOfItsOwn(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The field has a name besides the label it shares',
        fail: 'The label around the field belongs to another control, and the field has no other name',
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
  {
    id: 'plain-field-edge',
    evaluate: (node) =>
      fieldFrameResult(edgeLevels(node), canvasColor),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'The background, border, outline or a sharp shadow of the field has a contrast of at least 3:1 with its surroundings',
        fail: 'Neither the background nor the border of the field has a contrast of 3:1 with its surroundings',
        incomplete: 'The background around the field or the look of its edge could not be worked out',
      },
    },
  },
  {
    id: 'plain-focus-sign-forced',
    evaluate: (node) => !focusSignLostInForcedColors(node, focusStylesFor(node)),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'Something of the focus sign stays in forced colors, or the element has no focus sign to lose',
        fail: 'Focus is shown only by a shadow, a background or a color, which forced colors remove',
      },
    },
  },
  {
    id: 'plain-field-edge-forced',
    evaluate: (node) => !fieldEdgeLostInForcedColors(node),
    metadata: {
      impact: 'serious',
      messages: {
        pass: 'A border or an outline shows the edge of the field in forced colors, or the field has no visible edge to lose',
        fail: 'The edge of the field is shown only by a shadow or a background, which forced colors remove',
      },
    },
  },
];

/** No success criterion is about forced colors, so the rules below link to what the mode does. */
const FORCED_COLORS = 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors';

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
  {
    id: 'plain-field-border-contrast',
    selector: 'input, textarea, select',
    matches: isBorderField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag21aa', 'wcag1411'],
    all: ['plain-field-edge'],
    metadata: {
      description: 'Finds form fields whose background and border both have a contrast below 3:1 with the background around them',
      help: 'The edge of a form field should stand out from the page',
      helpUrl: `${UNDERSTANDING}non-text-contrast.html`,
    },
  },
  {
    id: 'plain-focus-forced-colors',
    selector: FOCUSABLE_SELECTOR,
    matches: isKeyboardFocusable,
    reviewOnFail: true,
    tags: ['plain-a11y', 'best-practice'],
    all: ['plain-focus-sign-forced'],
    metadata: {
      description: 'Finds focusable elements whose focus sign is drawn only with styles that forced colors remove',
      help: 'Keyboard focus should stay visible in forced colors',
      helpUrl: FORCED_COLORS,
    },
  },
  {
    id: 'plain-field-forced-colors',
    selector: 'input, textarea, select',
    matches: isBorderField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'best-practice'],
    all: ['plain-field-edge-forced'],
    metadata: {
      description: 'Finds form fields whose edge is drawn only with styles that forced colors remove',
      help: 'The edge of a form field should stay visible in forced colors',
      helpUrl: FORCED_COLORS,
    },
  },
  {
    id: 'plain-contact-autocomplete',
    selector: 'input',
    matches: isContactField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag21aa', 'wcag135'],
    all: ['plain-contact-purpose'],
    metadata: {
      description: 'Finds email and telephone fields without an autocomplete word',
      help: 'An email or telephone field should tell the browser what it asks for',
      helpUrl: `${UNDERSTANDING}identify-input-purpose.html`,
    },
  },
  {
    id: 'plain-shared-label',
    selector: 'input, select, textarea',
    matches: isSharedLabelField,
    reviewOnFail: true,
    tags: ['plain-a11y', 'wcag2a', 'wcag412'],
    all: ['plain-shared-label-name'],
    metadata: {
      description: 'Finds fields inside a label that belongs to another control, with no other name',
      help: 'Each field should have a label of its own',
      helpUrl: `${UNDERSTANDING}name-role-value.html`,
    },
  },
];

/** What `axe.configure` gets: our checks and rules, added to the ones axe has. */
export const OWN_RULES_SPEC: Spec = { checks, rules };

/**
 * Fields whose edge must be visible (TASK-42): text inputs, text areas and selects that are
 * enabled, not read-only and visible on screen. A field that is transparent or smaller than
 * 4 px on a side is hidden from sight, often the real select behind a custom one. A read-only
 * field is not for typing, and pages often show it as plain text.
 */
export function isBorderField(node: Element): boolean {
  const field =
    (node instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(node.type)) ||
    node instanceof HTMLTextAreaElement ||
    node instanceof HTMLSelectElement;
  if (!field || node.matches(':disabled') || style(node).opacity === '0') return false;
  if ((node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) && node.readOnly) return false;
  const box = node.getBoundingClientRect();
  return box.width >= 4 && box.height >= 4;
}

/** What can make an edge visible, as computed for an element or one of its pseudo-elements. */
function edgeLook(computed: CSSStyleDeclaration): FieldLook {
  return {
    backgroundColor: computed.backgroundColor,
    borders: [
      { width: computed.borderTopWidth, style: computed.borderTopStyle, color: computed.borderTopColor },
      { width: computed.borderRightWidth, style: computed.borderRightStyle, color: computed.borderRightColor },
      { width: computed.borderBottomWidth, style: computed.borderBottomStyle, color: computed.borderBottomColor },
      { width: computed.borderLeftWidth, style: computed.borderLeftStyle, color: computed.borderLeftColor },
    ],
    borderImageSource: computed.borderImageSource,
    outline: { width: computed.outlineWidth, style: computed.outlineStyle, color: computed.outlineColor },
    boxShadow: computed.boxShadow,
  };
}

/** True when an element or pseudo-element is drawn at all. */
function isShown(computed: CSSStyleDeclaration): boolean {
  return (
    computed.display !== 'none' &&
    computed.visibility !== 'hidden' &&
    computed.opacity !== '0' &&
    !isSqueezed(computed.transform)
  );
}

function boxOf(node: Element): Box {
  const { top, left, width, height } = node.getBoundingClientRect();
  return { top, left, width, height };
}

/** The parent of an element, also across the host of a shadow root. */
function parentOf(node: Element): Element | null {
  const root = node.getRootNode();
  return node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/** The background around an element: from its parent outwards. */
function surroundingsOf(node: Element): Rgba | null {
  const parent = parentOf(node);
  return backgroundBehind(parent === null ? [] : backgroundLayers(parent), canvasColor);
}

/** True when a wrapper holds a label of the field, also across shadow roots: then it is a group, not the edge. */
function holdsLabel(wrapper: Element, field: Element): boolean {
  const labels =
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement
      ? Array.from(field.labels ?? [])
      : [];
  return labels.some((label) => {
    for (let node: Element | null = label; node !== null; node = parentOf(node)) {
      if (node === wrapper) return true;
    }
    return false;
  });
}

/** At most this many wrappers around a field are measured. */
const MAX_FRAMES = 5;

/** A level around the field with the element it is measured on. */
interface FieldLevel extends EdgeLevel {
  element: Element;
}

/**
 * The field, and each wrapper that fits closely around it and holds no label of it, with what
 * may draw the edge there: the wrapper itself, its `::before` and `::after`, and positioned
 * elements in it that lie over the whole field (a box drawn only to show the edge).
 */
function edgeLevels(field: Element): FieldLevel[] {
  const fieldBox = boxOf(field);
  const levels: FieldLevel[] = [
    { element: field, looks: [edgeLook(style(field))], surroundings: surroundingsOf(field) },
  ];
  let inner = field;
  let frame = parentOf(field);
  for (
    let count = 0;
    frame !== null && count < MAX_FRAMES && isFrame(boxOf(frame), fieldBox) && !holdsLabel(frame, field);
    count += 1
  ) {
    const looks = [edgeLook(style(frame))];
    for (const pseudo of ['::before', '::after']) {
      const computed = window.getComputedStyle(frame, pseudo);
      if (computed.content !== 'none' && computed.content !== 'normal' && isShown(computed)) looks.push(edgeLook(computed));
    }
    for (const piece of Array.from(frame.children)) {
      const computed = style(piece);
      if (piece !== inner && computed.position === 'absolute' && isShown(computed) && coversField(boxOf(piece), fieldBox)) {
        looks.push(edgeLook(computed));
      }
    }
    levels.push({ element: frame, looks, surroundings: surroundingsOf(frame) });
    inner = frame;
    frame = parentOf(frame);
  }
  return levels;
}

/**
 * True when the edge of a field is visible now, but only through a background or a shadow, so
 * nothing of it is left in forced colors (TASK-49). A field whose edge is weak or cannot be told
 * belongs to `plain-field-border-contrast`, so no field is in both.
 */
function fieldEdgeLostInForcedColors(field: Element): boolean {
  const levels = edgeLevels(field);
  if (fieldFrameResult(levels, canvasColor) !== true) return false;
  if (levels.some((level) => level.looks.some(hasLine))) return false;
  return (
    !keepsOwnColors(field, focusStylesFor(field).forced) &&
    !levels.some(({ element }) => hasForcedLine(element, focusStylesFor(element).forced))
  );
}
