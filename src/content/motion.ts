import { isFontService, openShadowRoots } from './focusStyle';

/**
 * The reduced motion check (TASK-41). It finds parts of the page that keep moving while no
 * style sheet the browser lets a script read mentions `prefers-reduced-motion`. The first part
 * decides on plain values, so it can be tested without a browser; the second part reads the
 * animations and the style sheets of the page. Nothing on the page is paused or changed.
 */

/**
 * Keyframe properties, as `getKeyframes()` names them, that change the position, the size or the
 * shape of an element. A change of color, opacity, shadow or blur alone is not motion. `offset`
 * alone is the place of a keyframe, not a property; the CSS `offset` shorthand is `cssOffset`.
 */
const MOTION_PROPERTY =
  /^(?:transform|translate|rotate|scale|cssOffset|offset[A-Z]\w*|top|right|bottom|left|inset\w*|margin\w*|width|height|inlineSize|blockSize|backgroundPosition\w*|objectPosition)$/;

/** True for a keyframe property that moves an element or changes its size or shape. */
export function isMotionProperty(name: string): boolean {
  return MOTION_PROPERTY.test(name);
}

/** True when the keyframes of an animation change a motion property. */
export function animatesMotion(keyframes: readonly Keyframe[]): boolean {
  return keyframes.some((keyframe) => Object.keys(keyframe).some(isMotionProperty));
}

/** What the check needs to know about one animation. */
export interface AnimationFacts {
  /** True for an animation made by a CSS `animation`, not by a transition or by a script. */
  css: boolean;
  playState: AnimationPlayState;
  /** How many times it repeats: `Infinity` for `animation-iteration-count: infinite`. */
  iterations: number;
  keyframes: readonly Keyframe[];
}

/** True for a CSS animation that runs now, repeats without end and moves something. */
export function isEndlessMotion(facts: AnimationFacts): boolean {
  return facts.css && facts.playState === 'running' && facts.iterations === Infinity && animatesMotion(facts.keyframes);
}

/** True when a media condition asks about reduced motion, in either direction. */
export function mentionsReducedMotion(condition: string): boolean {
  return /prefers-reduced-motion/i.test(condition);
}

/**
 * What the page says about reduced motion:
 * - `handled`: a readable style sheet mentions `prefers-reduced-motion`;
 * - `unknown`: no readable one does, but some style sheets could not be read;
 * - `missing`: every style sheet was read and none mentions it.
 */
export type MotionVerdict = 'handled' | 'unknown' | 'missing';

export function motionVerdict(mentioned: boolean, unreadable: number): MotionVerdict {
  if (mentioned) return 'handled';
  return unreadable > 0 ? 'unknown' : 'missing';
}

/** What the style sheets of one document or shadow root say about reduced motion. */
export interface ReducedMotionStyles {
  mentioned: boolean;
  /** Style sheets that could not be read, such as sheets from other addresses. */
  unreadable: number;
}

function mediaApplies(media: MediaList): boolean {
  return media.mediaText === '' || window.matchMedia(media.mediaText).matches;
}

function visitRules(styles: ReducedMotionStyles, rules: CSSRuleList): void {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSImportRule) {
      if (mentionsReducedMotion(rule.media.mediaText)) styles.mentioned = true;
      else if (rule.styleSheet !== null) visitSheet(styles, rule.styleSheet);
    } else if (rule instanceof CSSMediaRule && mentionsReducedMotion(rule.media.mediaText)) {
      styles.mentioned = true;
    } else if (rule instanceof CSSStyleRule || rule instanceof CSSGroupingRule) {
      // @media, @supports, @layer, @container and nested rules: a mention may be inside.
      visitRules(styles, rule.cssRules);
    }
  }
}

function visitSheet(styles: ReducedMotionStyles, sheet: CSSStyleSheet): void {
  if (sheet.disabled) return;
  // The media of a <link> or <style> element can be read also for a sheet from another address.
  if (mentionsReducedMotion(sheet.media.mediaText)) {
    styles.mentioned = true;
    return;
  }
  if (!mediaApplies(sheet.media)) return;
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    // A style sheet from another address: the browser does not let a script read it.
    if (!isFontService(sheet.href)) styles.unreadable += 1;
    return;
  }
  visitRules(styles, rules);
}

/** Reads every style sheet of a document or a shadow root, also the adopted ones. */
export function readReducedMotion(root: Document | ShadowRoot): ReducedMotionStyles {
  const styles: ReducedMotionStyles = { mentioned: false, unreadable: 0 };
  for (const sheet of [...Array.from(root.styleSheets), ...root.adoptedStyleSheets]) {
    visitSheet(styles, sheet);
  }
  return styles;
}

/** What the check found on the page. */
export interface MotionState {
  /** Visible elements with endless motion on themselves or on their `::before` or `::after`. */
  moving: ReadonlySet<Element>;
  /** What the style sheets say. Not read, and `handled`, when nothing moves. */
  verdict: MotionVerdict;
}

function factsOf(animation: Animation, effect: KeyframeEffect): AnimationFacts {
  return {
    css: animation instanceof CSSAnimation,
    playState: animation.playState,
    iterations: effect.getComputedTiming().iterations ?? 1,
    keyframes: effect.getKeyframes(),
  };
}

/** Reads the animations of a document and of its open shadow roots, and then its style sheets. */
export function readMotionState(document: Document): MotionState {
  const roots: (Document | ShadowRoot)[] = [document, ...openShadowRoots(document)];
  const moving = new Set<Element>();
  // `document.getAnimations()` leaves out the animations inside shadow roots, so each root is asked.
  for (const animation of roots.flatMap((root) => root.getAnimations())) {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect) || effect.target === null) continue;
    // For an animation of ::before or ::after the target is the element itself.
    const target = effect.target;
    if (isEndlessMotion(factsOf(animation, effect)) && target.checkVisibility({ visibilityProperty: true })) {
      moving.add(target);
    }
  }
  if (moving.size === 0) return { moving, verdict: 'handled' };
  const styles = roots.map(readReducedMotion);
  return {
    moving,
    verdict: motionVerdict(
      styles.some((read) => read.mentioned),
      styles.reduce((sum, read) => sum + read.unreadable, 0),
    ),
  };
}

let state: MotionState | null = null;

/** The motion of the page, read once per check. */
export function motionState(): MotionState {
  state ??= readMotionState(document);
  return state;
}

/** Forgets what the last check read: the page may have changed since. */
export function resetMotionState(): void {
  state = null;
}
