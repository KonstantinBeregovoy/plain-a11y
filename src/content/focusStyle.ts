import {
  drawsWith,
  EMPTY_VALUES,
  isTransparentColor,
  isZeroLength,
  SIDES,
  type Declarations,
} from './cssValues';
import {
  borderChanges,
  drawsForcedLine,
  forcedFocusSign,
  forcedMediaQuery,
  optsOutOfForcedColors,
  removesForcedOutline,
  type BorderLine,
} from './forcedColors';

/**
 * The focus indicator check (TASK-34, option A). It reads the page's own style sheets and never
 * moves focus. The first part works on selector text and declared values only, so it can be
 * tested without a browser; the second part walks the style sheets of a document or a shadow root.
 *
 * What it does not do: work out the cascade (specificity, `@layer` order, `!important`), evaluate
 * `@container` conditions, read style sheets of other addresses, or see a focus style that a
 * script sets with a class. Every finding goes to the manual review.
 *
 * The same walk also collects what the style sheets say when forced colors are on (TASK-49),
 * apart from what they say now, so that the first check does not change.
 */

const FOCUS_PSEUDO_CLASSES = new Set(['focus', 'focus-visible', 'focus-within']);
/** Pseudo-elements that can draw a focus sign for their element. Any other one is skipped. */
const BOX_PSEUDO_ELEMENTS = new Set(['before', 'after']);
/** A pseudo-class that matches every element, put in place of a focus pseudo-class. */
const ANY = ':is(*)';

const HEX = /[0-9a-f]/i;
const IDENT = /[\w-]/;

interface PlainChar {
  index: number;
  char: string;
  /** Names of the functions around this character, innermost last, such as `:not` or `:is`. */
  functions: readonly string[];
}

/**
 * The characters of a selector that have a meaning: escapes, strings and attribute selectors
 * (`[...]`) are skipped. A `(` and its `)` are given too, with the function they belong to.
 */
function plainChars(selector: string): PlainChar[] {
  const result: PlainChar[] = [];
  const functions: string[] = [];
  let index = 0;
  while (index < selector.length) {
    const char = selector[index] ?? '';
    if (char === '\\') {
      index += 1;
      if (HEX.test(selector[index] ?? '')) {
        let digits = 0;
        while (digits < 6 && HEX.test(selector[index] ?? '')) {
          index += 1;
          digits += 1;
        }
        if (/\s/.test(selector[index] ?? '')) index += 1;
      } else {
        index += 1;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      index = skipString(selector, index);
      continue;
    }
    if (char === '[') {
      index += 1;
      while (index < selector.length && selector[index] !== ']') {
        const inside = selector[index] ?? '';
        if (inside === '\\') index += 2;
        else if (inside === '"' || inside === "'") index = skipString(selector, index);
        else index += 1;
      }
      index += 1;
      continue;
    }
    if (char === '(') {
      result.push({ index, char, functions: [...functions] });
      functions.push(nameBefore(selector, index));
      index += 1;
      continue;
    }
    if (char === ')') {
      functions.pop();
      result.push({ index, char, functions: [...functions] });
      index += 1;
      continue;
    }
    result.push({ index, char, functions: [...functions] });
    index += 1;
  }
  return result;
}

function skipString(selector: string, start: number): number {
  const quote = selector[start];
  let index = start + 1;
  while (index < selector.length && selector[index] !== quote) {
    index += selector[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

/** The function name before a `(`, with its colons: `:not`, `:is`, `::part`, `nth-child` without one. */
function nameBefore(selector: string, open: number): string {
  let start = open;
  while (start > 0 && IDENT.test(selector[start - 1] ?? '')) start -= 1;
  while (start > 0 && selector[start - 1] === ':') start -= 1;
  return selector.slice(start, open).toLowerCase();
}

/** The selectors of a list, split at the commas that are not inside a function. */
export function splitSelectorList(selector: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const { index, char, functions } of plainChars(selector)) {
    if (char === ',' && functions.length === 0) {
      parts.push(selector.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

/**
 * The full selector of a nested rule: each `&` stands for the parent, and a selector
 * without `&` is a descendant of the parent.
 */
export function resolveNested(child: string, parent: string): string {
  const outer = `:is(${parent})`;
  return splitSelectorList(child)
    .map((part) => {
      const amps = plainChars(part).filter(({ char }) => char === '&');
      if (amps.length === 0) return `${outer} ${part}`;
      let result = '';
      let last = 0;
      for (const { index } of amps) {
        result += part.slice(last, index) + outer;
        last = index + 1;
      }
      return result + part.slice(last);
    })
    .join(', ');
}

/** How one selector of a list relates to focus. */
export interface FocusSelector {
  /**
   * - `plain`: no focus state; it applies to an element as it is now.
   * - `focus`: it applies while the element itself has focus (the focus state is on the
   *   element the selector points at).
   * - `focus-nearby`: a focus state on another element of the selector, such as
   *   `.card:focus-visible .title`, or on the element through a pseudo-element.
   * - `skip`: not counted: a negated focus state (`:not(:focus-visible)`, mouse focus only),
   *   a focus state inside `:has()`, `:host`, `::slotted()` or another pseudo-element.
   */
  kind: 'plain' | 'focus' | 'focus-nearby' | 'skip';
  /** The selector with every focus pseudo-class and `::before` or `::after` taken out, for `matches()`. */
  match: string;
}

/** Reads one selector (no commas) and says how it relates to focus. */
export function readFocusSelector(selector: string): FocusSelector {
  const chars = plainChars(selector);
  // Where the last compound (the element the selector points at) starts.
  let subjectStart = 0;
  for (const { index, char, functions } of chars) {
    if (functions.length === 0 && (/\s/.test(char) || char === '>' || char === '+' || char === '~')) {
      subjectStart = index + 1;
    }
  }
  const cuts: { start: number; end: number; put: string }[] = [];
  let focusInSubject = false;
  let focusElsewhere = false;
  let pseudoElement = false;
  for (let position = 0; position < chars.length; position += 1) {
    const current = chars[position];
    if (current === undefined || current.char !== ':') continue;
    const doubled = chars[position + 1]?.char === ':' && chars[position + 1]?.index === current.index + 1;
    const nameStart = current.index + (doubled ? 2 : 1);
    let nameEnd = nameStart;
    while (IDENT.test(selector[nameEnd] ?? '')) nameEnd += 1;
    const name = selector.slice(nameStart, nameEnd).toLowerCase();
    if (doubled) position += 1;
    if (doubled || name === 'before' || name === 'after') {
      // A pseudo-element: only ::before and ::after (also written with one colon) can draw a focus sign.
      if (!BOX_PSEUDO_ELEMENTS.has(name) || current.functions.length > 0) return { kind: 'skip', match: selector };
      pseudoElement = true;
      cuts.push({ start: current.index, end: nameEnd, put: '' });
      continue;
    }
    if (name === 'host' || name === 'host-context') return { kind: 'skip', match: selector };
    if (!FOCUS_PSEUDO_CLASSES.has(name) || selector[nameEnd] === '(') continue;
    if (current.functions.some((fn) => fn === ':not' || fn === ':has')) return { kind: 'skip', match: selector };
    cuts.push({ start: current.index, end: nameEnd, put: ANY });
    if (current.index >= subjectStart && current.functions.length === 0) focusInSubject = true;
    else focusElsewhere = true;
  }
  let match = '';
  let last = 0;
  for (const cut of cuts) {
    match += selector.slice(last, cut.start) + cut.put;
    last = cut.end;
  }
  match = (match + selector.slice(last)).trim();
  if (match === '') match = '*';
  if (!focusInSubject && !focusElsewhere) return { kind: pseudoElement ? 'skip' : 'plain', match };
  return { kind: focusInSubject && !pseudoElement ? 'focus' : 'focus-nearby', match };
}

/** True when a rule takes the outline away: no style, no width, or a color that cannot be seen. */
export function removesOutline(get: Declarations): boolean {
  const style = get('outline-style').trim().toLowerCase();
  const width = get('outline-width');
  const color = get('outline-color');
  return style === 'none' || (width !== '' && isZeroLength(width)) || (color !== '' && isTransparentColor(color));
}

const BORDER_PROPERTIES = SIDES.flatMap((side) => ['color', 'style', 'width'].map((part) => `border-${side}-${part}`));
const SIGN_PROPERTIES = ['box-shadow', 'background-color', 'background-image', 'text-decoration-line', ...BORDER_PROPERTIES];

/**
 * Shorthands of the sign properties. A shorthand written with `var()` leaves its longhands empty
 * in the style sheet, so only the shorthand tells that something is drawn.
 */
const SIGN_SHORTHANDS = [
  'outline',
  'background',
  'text-decoration',
  'border',
  'border-color',
  'border-style',
  'border-width',
  ...SIDES.map((side) => `border-${side}`),
  'border-block',
  'border-inline',
];

/**
 * True when a rule draws a visible sign: an outline again, a box shadow, a border,
 * a background or an underline. A shorthand with `var()` counts as a sign: its value is
 * only known on the page, and a rule written for focus rarely sets it to nothing.
 */
export function drawsFocusSign(get: Declarations): boolean {
  const outline = get('outline-style').trim().toLowerCase();
  if (!EMPTY_VALUES.has(outline) && !removesOutline(get)) return true;
  if (SIGN_PROPERTIES.some((property) => drawsWith(get(property)))) return true;
  return SIGN_SHORTHANDS.some((property) => /var\(/i.test(get(property)));
}

/** Web font services: their style sheets hold `@font-face` rules only, so they are not counted as unreadable. */
export function isFontService(href: string | null): boolean {
  if (href === null) return false;
  try {
    return new URL(href).hostname.startsWith('fonts.');
  } catch {
    return false;
  }
}

/** A focus rule that still draws a sign in forced colors. */
export interface KeptSign {
  /** The selector, for `matches()`. */
  match: string;
  /**
   * Null when the sign is there for sure. Otherwise the rule only sets these border lines, and
   * they are a sign only on an element whose border is different without focus.
   */
  borders: readonly BorderLine[] | null;
}

/** What the style sheets say when forced colors are on (TASK-49). All selectors are for `matches()`. */
export interface ForcedStyles {
  /** Rules that take the outline away also in forced colors. */
  removals: string[];
  /** Focus rules whose sign stays visible in forced colors. */
  kept: KeptSign[];
  /** Rules that switch forced colors off for an element, by themselves or while it has focus. */
  optOuts: string[];
  /** Rules that apply only in forced colors and draw a border or an outline without any focus state. */
  lines: string[];
}

/** What the style sheets of one document or shadow root say about focus. */
export interface FocusStyles {
  /** Selectors (for `matches()`) of rules that take the outline away from an element or from its focus state. */
  removals: string[];
  /** Selectors (for `matches()`) of focus rules that draw a visible sign. */
  signs: string[];
  /** Style sheets that could not be read, such as sheets from other addresses. */
  unreadable: number;
  forced: ForcedStyles;
}

/** When a rule applies: on the page as it is now, and on the same page in forced colors. */
interface Applies {
  now: boolean;
  forced: boolean;
  /** False inside conditions that are not worked out, such as `@container`. */
  certain: boolean;
}

/** Narrows down when a rule applies by the media around it. Null when it never does. */
function withMedia(applies: Applies, media: MediaList | null | undefined): Applies | null {
  const text = media?.mediaText ?? '';
  if (text === '') return applies;
  const now = window.matchMedia(text).matches;
  const query = forcedMediaQuery(text);
  const forced = query === text ? now : window.matchMedia(query).matches;
  const result = { ...applies, now: applies.now && now, forced: applies.forced && forced };
  return result.now || result.forced ? result : null;
}

function addRule(styles: FocusStyles, selector: string, get: Declarations, applies: Applies): void {
  if (applies.now) addCurrentRule(styles, selector, get, applies.certain);
  if (applies.forced) addForcedRule(styles.forced, selector, get, applies);
}

function addCurrentRule(styles: FocusStyles, selector: string, get: Declarations, certain: boolean): void {
  const removes = removesOutline(get);
  const draws = drawsFocusSign(get);
  if (!removes && !draws) return;
  for (const part of splitSelectorList(selector)) {
    const read = readFocusSelector(part);
    if (removes && certain && (read.kind === 'plain' || read.kind === 'focus')) styles.removals.push(read.match);
    if (draws && (read.kind === 'focus' || read.kind === 'focus-nearby')) styles.signs.push(read.match);
  }
}

function addForcedRule(forced: ForcedStyles, selector: string, get: Declarations, applies: Applies): void {
  const removes = applies.certain && removesForcedOutline(get);
  const sign = forcedFocusSign(get);
  const optsOut = optsOutOfForcedColors(get);
  // A line that is drawn without forced colors too is in the computed style of the field already.
  const line = !applies.now && drawsForcedLine(get);
  if (!removes && sign === null && !optsOut && !line) return;
  for (const part of splitSelectorList(selector)) {
    const { kind, match } = readFocusSelector(part);
    if (kind === 'skip') continue;
    if (kind !== 'focus-nearby') {
      if (removes) forced.removals.push(match);
      if (optsOut) forced.optOuts.push(match);
    }
    if (kind === 'plain') {
      if (line) forced.lines.push(match);
    } else if (sign !== null) {
      // The border of a pseudo-element or of another element is not compared: it counts as a sign.
      forced.kept.push({ match, borders: kind === 'focus' && sign !== 'certain' ? sign : null });
    }
  }
}

/**
 * Walks a list of rules. `parent` is the selector of the style rule around nested rules.
 * Where `applies.certain` is false a rule may draw a sign, but it is never counted as taking
 * the outline away.
 */
function visitRules(styles: FocusStyles, rules: CSSRuleList, parent: string | null, applies: Applies): void {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const selector = parent === null ? rule.selectorText : resolveNested(rule.selectorText, parent);
      addRule(styles, selector, (property) => rule.style.getPropertyValue(property), applies);
      visitRules(styles, rule.cssRules, selector, applies);
    } else if (typeof CSSNestedDeclarations !== 'undefined' && rule instanceof CSSNestedDeclarations) {
      if (parent !== null) addRule(styles, parent, (property) => rule.style.getPropertyValue(property), applies);
    } else if (rule instanceof CSSImportRule) {
      const inside = withMedia(applies, rule.media);
      if (inside !== null && rule.styleSheet !== null) visitSheet(styles, rule.styleSheet, inside);
    } else if (rule instanceof CSSMediaRule) {
      const inside = withMedia(applies, rule.media);
      if (inside !== null) visitRules(styles, rule.cssRules, parent, inside);
    } else if (rule instanceof CSSSupportsRule) {
      if (CSS.supports(rule.conditionText)) visitRules(styles, rule.cssRules, parent, applies);
    } else if (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) {
      visitRules(styles, rule.cssRules, parent, applies);
    } else if (
      (typeof CSSScopeRule !== 'undefined' && rule instanceof CSSScopeRule) ||
      (typeof CSSStartingStyleRule !== 'undefined' && rule instanceof CSSStartingStyleRule)
    ) {
      // Scoped selectors are relative to the scope, and starting styles last only for a moment.
      continue;
    } else if (rule instanceof CSSGroupingRule) {
      // @container and anything newer: the condition is not worked out.
      visitRules(styles, rule.cssRules, parent, { ...applies, certain: false });
    }
  }
}

function visitSheet(styles: FocusStyles, sheet: CSSStyleSheet, around: Applies): void {
  if (sheet.disabled) return;
  const applies = withMedia(around, sheet.media);
  if (applies === null) return;
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    // A style sheet from another address: the browser does not let a script read it.
    if (applies.now && !isFontService(sheet.href)) styles.unreadable += 1;
    return;
  }
  visitRules(styles, rules, null, applies);
}

/** Reads every style sheet of a document or a shadow root, also the adopted ones. */
export function readFocusStyles(root: Document | ShadowRoot): FocusStyles {
  const styles: FocusStyles = {
    removals: [],
    signs: [],
    unreadable: 0,
    forced: { removals: [], kept: [], optOuts: [], lines: [] },
  };
  for (const sheet of [...Array.from(root.styleSheets), ...root.adoptedStyleSheets]) {
    visitSheet(styles, sheet, { now: true, forced: true, certain: true });
  }
  return styles;
}

function safeMatches(element: Element, selector: string): boolean {
  try {
    return element.matches(selector);
  } catch {
    return false;
  }
}

function safeContains(element: Element, selector: string): boolean {
  try {
    return element.querySelector(selector) !== null;
  } catch {
    return false;
  }
}

function inlineDeclarations(element: Element): Declarations | null {
  return element instanceof HTMLElement || element instanceof SVGElement
    ? (property) => element.style.getPropertyValue(property)
    : null;
}

/** True when a focus rule applies to an element, or draws on an element inside it. */
function reaches(element: Element, selector: string): boolean {
  return safeMatches(element, selector) || safeContains(element, selector);
}

function outlineRemoved(element: Element, styles: FocusStyles): boolean {
  const inline = inlineDeclarations(element);
  return (
    (inline !== null && removesOutline(inline)) || styles.removals.some((selector) => safeMatches(element, selector))
  );
}

/**
 * True when the page takes the outline away from an element in focus and no focus rule
 * draws a sign instead, on the element, on its `::before` or `::after`, or on an element inside it.
 */
export function focusSignMissing(element: Element, styles: FocusStyles): boolean {
  return outlineRemoved(element, styles) && !styles.signs.some((selector) => reaches(element, selector));
}

/** True when the page keeps its own colors on an element in forced colors, so nothing on it is lost. */
export function keepsOwnColors(element: Element, forced: ForcedStyles): boolean {
  if (window.getComputedStyle(element).getPropertyValue('forced-color-adjust') === 'none') return true;
  // The property is inherited, so a rule on an element around this one counts too.
  return forced.optOuts.some((selector) => {
    try {
      return element.closest(selector) !== null;
    } catch {
      return false;
    }
  });
}

/** True when a rule for forced colors only draws a border or an outline on an element. */
export function hasForcedLine(element: Element, forced: ForcedStyles): boolean {
  return forced.lines.some((selector) => safeMatches(element, selector));
}

/**
 * True when an element shows keyboard focus now, but nothing of it is left in forced colors
 * (TASK-49): the page takes the outline away and draws only what forced colors remove. An
 * element without any sign belongs to `focusSignMissing`, so no element is in both.
 */
export function focusSignLostInForcedColors(element: Element, styles: FocusStyles): boolean {
  const { forced } = styles;
  if (!outlineRemoved(element, styles) || !styles.signs.some((selector) => reaches(element, selector))) return false;
  const inline = inlineDeclarations(element);
  const removed =
    (inline !== null && removesForcedOutline(inline)) ||
    forced.removals.some((selector) => safeMatches(element, selector));
  if (!removed || keepsOwnColors(element, forced)) return false;
  return !forced.kept.some(({ match, borders }) => {
    if (!reaches(element, match)) return false;
    // An element that has focus right now shows its focus border already, so there is nothing to compare with.
    if (borders === null || !safeMatches(element, match) || element.matches(':focus, :focus-within')) return true;
    const computed = window.getComputedStyle(element);
    return borderChanges(borders, (property) => computed.getPropertyValue(property));
  });
}

/** Elements the browser makes focusable by themselves. */
const NATIVE_FOCUSABLE = 'a[href], area[href], button, input, select, textarea, summary';

/** Elements that can get keyboard focus, for the rule selector; `isKeyboardFocusable` narrows them down. */
export const FOCUSABLE_SELECTOR = `${NATIVE_FOCUSABLE}, [tabindex], [contenteditable]`;

/** True for an element a person reaches with the Tab key (not disabled, no negative `tabindex`). */
export function isKeyboardFocusable(node: Element): boolean {
  const tabindex = node.getAttribute('tabindex');
  if (tabindex !== null) return Number.parseInt(tabindex, 10) >= 0 && !node.matches(':disabled');
  if (node.matches(NATIVE_FOCUSABLE)) {
    return !node.matches(':disabled') && !(node instanceof HTMLInputElement && node.type === 'hidden');
  }
  // Left: an editable region without tabindex, focusable only at its root.
  if (!(node instanceof HTMLElement) || !node.isContentEditable) return false;
  const parent = node.parentElement;
  return !(parent instanceof HTMLElement && parent.isContentEditable);
}

/** Every open shadow root of a document, also the nested ones. */
export function openShadowRoots(root: Document | ShadowRoot): ShadowRoot[] {
  const found: ShadowRoot[] = [];
  for (const element of Array.from(root.querySelectorAll('*'))) {
    if (element.shadowRoot !== null) {
      found.push(element.shadowRoot, ...openShadowRoots(element.shadowRoot));
    }
  }
  return found;
}
