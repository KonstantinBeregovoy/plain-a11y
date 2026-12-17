import type { HighlightTarget, ViolationItem } from '../report/violations';

/**
 * Lost focus (TASK-37). Unlike the other own checks, this one is not an axe rule: it watches the
 * page over time, from the first check until the page is reloaded. When the element with keyboard
 * focus disappears and focus falls back to the page itself, a keyboard or screen reader user is
 * thrown back to the top of the page. A snapshot of the page cannot see that.
 *
 * Measured on 17 December 2026 (tasks/TASK-37.md): when the focused element is removed (at once) or
 * hidden, disabled or made inert (at the next rendering), `document.activeElement` becomes `body`.
 * Chromium 156 fires `focusout` with no `relatedTarget` then. Firefox 163 fires no `focusout` when
 * the element is removed, and not always when it is hidden.
 */
export const FOCUS_LOSS_RULE_ID = 'plain-focus-lost';

/**
 * How long the page has to put focus somewhere itself before the loss counts. The decision is
 * taken earlier when the person presses a key or a mouse button: then they act from where focus is.
 */
export const FOCUS_LOSS_GRACE_MS = 1000;

/** What happened to the element that had focus, read after the grace time. */
export type ElementState = 'removed' | 'hidden' | 'disabled' | 'inert' | 'alive';

/** What is known about one focusout with no new target, read when the decision is taken. */
export interface FocusLossFacts {
  /** `document.activeElement` is the body or nothing. */
  focusOnBody: boolean;
  elementState: ElementState;
  /** The address changed since the element got focus: a single-page site went to another page. */
  addressChanged: boolean;
}

/**
 * Focus is lost when the element that had it is gone (removed, hidden, disabled or inert) and
 * focus is left on the body. A click on an empty part of the page, a switch to another window or
 * Tab past the last element leave the element as it is, so they never count. A move to another page
 * of a single-page site is a different problem with different advice, so it does not count either.
 */
export function isFocusLoss(facts: FocusLossFacts): boolean {
  return facts.focusOnBody && facts.elementState !== 'alive' && !facts.addressChanged;
}

export function elementState(element: Element): ElementState {
  if (!element.isConnected) return 'removed';
  if (!element.checkVisibility()) return 'hidden';
  if (element.matches(':disabled')) return 'disabled';
  if (element.closest('[inert]') !== null) return 'inert';
  return 'alive';
}

/** The element itself and everything around it, up to the document, also out of shadow roots. */
export function ancestry(element: Element): Element[] {
  const chain: Element[] = [];
  let current: Element | null = element;
  while (current !== null) {
    chain.push(current);
    const parent: Element | null = current.parentElement;
    if (parent !== null) {
      current = parent;
    } else {
      const root = current.getRootNode();
      current = root instanceof ShadowRoot ? root.host : null;
    }
  }
  return chain;
}

/** A selector that finds this element, and only it, within its document or shadow root. */
function selectorWithin(element: Element, root: Document | ShadowRoot): string | null {
  const parts: string[] = [];
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    if (node.id !== '') {
      // An attribute selector needs no escaping of the id beyond quotes and backslashes.
      const byId = `[id="${node.id.replace(/["\\]/g, '\\$&')}"]`;
      if (root.querySelectorAll(byId).length === 1) {
        parts.unshift(byId);
        break;
      }
    }
    const name = node.localName;
    const siblings = node.parentElement
      ? [...node.parentElement.children]
      : [...root.children];
    const same = siblings.filter((sibling) => sibling.localName === name);
    parts.unshift(same.length > 1 ? `${name}:nth-of-type(${same.indexOf(node) + 1})` : name);
  }
  const selector = parts.join(' > ');
  return root.querySelector(selector) === element ? selector : null;
}

/** Where “Show on page” finds the element: a selector, or a path through open shadow roots. */
export function highlightTargetFor(element: Element): HighlightTarget | null {
  const path: string[] = [];
  let current: Element = element;
  for (;;) {
    const root = current.getRootNode();
    if (!(root instanceof Document) && !(root instanceof ShadowRoot)) return null;
    const selector = selectorWithin(current, root);
    if (selector === null) return null;
    path.unshift(selector);
    if (root instanceof Document) break;
    current = root.host;
  }
  return path.length === 1 ? (path[0] ?? null) : path;
}

/**
 * The nearest element around the lost one that is still on the page and visible, such as the list
 * a row was removed from. The body and the root element say nothing, so they are not used.
 */
export function survivingContainer(chain: readonly Element[], document: Document): Element | null {
  for (const element of chain.slice(1)) {
    if (element === document.body || element === document.documentElement) return null;
    if (element.isConnected && element.checkVisibility()) return element;
  }
  return null;
}

/** One loss of focus, as kept until the check reads it. */
export interface FocusLoss {
  /** The address when it happened. */
  url: string;
  /** The container that is still on the page, or null when there is none to show. */
  target: HighlightTarget | null;
}

/** All losses seen on the current page, as one review item; null when there were none. */
export function focusLossItem(losses: readonly FocusLoss[], url: string): ViolationItem | null {
  const here = losses.filter((loss) => loss.url === url);
  if (here.length === 0) return null;
  const seen = new Set<string>();
  const targets: HighlightTarget[] = [];
  for (const { target } of here) {
    if (target === null) continue;
    const key = JSON.stringify(target);
    if (seen.has(key)) continue;
    seen.add(key);
    targets.push(target);
  }
  return {
    id: FOCUS_LOSS_RULE_ID,
    help: 'Keyboard focus was lost when an element disappeared',
    impact: 'unknown',
    nodeCount: here.length,
    targets,
  };
}

export interface FocusWatch {
  /** When the watch started, in milliseconds since 1970. */
  since: number;
  losses(): readonly FocusLoss[];
}

/** Starts watching focus on the page. Only the top document is watched. */
export function watchFocus(window: Window, graceMs: number = FOCUS_LOSS_GRACE_MS): FocusWatch {
  const { document } = window;
  const losses: FocusLoss[] = [];
  // Read when an element gets focus: once it is removed, what was around it cannot be found.
  let focused: Element | null = null;
  let focusedChain: Element[] = [];
  let addressAtFocus = window.location.href;
  /** Decisions still waiting for the grace time or for the person to act, one per element. */
  const waiting = new Map<Element, () => void>();
  /** Elements already counted, so that one loss is never counted twice. */
  const counted = new WeakSet<Element>();

  function consider(target: Element, chain: readonly Element[], address: string) {
    if (waiting.has(target) || counted.has(target)) return;
    const decide = () => {
      window.clearTimeout(timer);
      waiting.delete(target);
      const active = document.activeElement;
      const facts: FocusLossFacts = {
        focusOnBody: active === null || active === document.body,
        elementState: elementState(target),
        addressChanged: window.location.href !== address,
      };
      if (!isFocusLoss(facts)) return;
      counted.add(target);
      const container = survivingContainer(chain, document);
      losses.push({ url: address, target: container === null ? null : highlightTargetFor(container) });
    };
    const timer = window.setTimeout(decide, graceMs);
    waiting.set(target, decide);
  }

  // Chromium says when focus leaves: `focusout` with no new target. Firefox 163 says nothing when
  // the focused element is removed (measured on 17 December 2026), so any change of the page while
  // an element has focus also leads to a decision. Shadow roots are watched once focus was inside.
  // Only a change that already took the element away counts, so the grace time starts at the loss.
  const observer = new MutationObserver(() => {
    if (focused === null) return;
    if (elementState(focused) === 'alive' && document.activeElement === focused) return;
    consider(focused, focusedChain, addressAtFocus);
  });
  const OBSERVED = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'disabled', 'inert', 'open'],
  };
  observer.observe(document, OBSERVED);
  const observedRoots = new WeakSet<ShadowRoot>();

  document.addEventListener(
    'focusin',
    (event) => {
      const target = event.composedPath()[0];
      if (!(target instanceof Element)) return;
      focused = target;
      focusedChain = ancestry(target);
      addressAtFocus = window.location.href;
      for (const element of focusedChain) {
        const root = element.getRootNode();
        if (root instanceof ShadowRoot && !observedRoots.has(root)) {
          observedRoots.add(root);
          observer.observe(root, OBSERVED);
        }
      }
    },
    true,
  );

  document.addEventListener(
    'focusout',
    (event) => {
      // Focus left on its own terms, so a later change of the page is not about this element.
      focused = null;
      if (event.relatedTarget !== null) return;
      const target = event.composedPath()[0];
      if (!(target instanceof Element)) return;
      consider(target, focusedChain[0] === target ? focusedChain : ancestry(target), addressAtFocus);
    },
    true,
  );

  // A key or a mouse button pressed while a decision waits: the person acts from where focus is now,
  // for example Tab from the start of the page. Read before the browser moves focus.
  const decideNow = () => {
    for (const decide of [...waiting.values()]) decide();
  };
  document.addEventListener('keydown', decideNow, true);
  document.addEventListener('pointerdown', decideNow, true);

  return { since: Date.now(), losses: () => losses };
}
