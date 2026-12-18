/**
 * Helpers for the own check of sign-in fields that block pasting (TASK-39). A password or a
 * one-time code that cannot be pasted has to be typed by hand, which takes away the help of a
 * password manager or of copying the code from a message.
 * Only inline `onpaste` attributes are read, as text. They are never run. A blocker added by a
 * script with `addEventListener` cannot be seen.
 */
import { autocompleteWords, isPasswordField } from './autocomplete';

/** A password field, or an enabled input whose `autocomplete` says it takes a one-time code. */
export function isSignInSecretField(node: Element): boolean {
  if (isPasswordField(node)) return true;
  return node instanceof HTMLInputElement && !node.disabled && autocompleteWords(node).includes('one-time-code');
}

/**
 * Signs in a handler text that it cancels the event: `return false` (also `return !1`),
 * a call to `preventDefault()` on any name, or `returnValue = false`.
 */
const CANCEL_PATTERNS: readonly RegExp[] = [
  /\breturn(?:\s+false\b|\s*!\s*1\b)/,
  /\.\s*preventDefault\s*\(/,
  /\.\s*returnValue\s*=(?!=)\s*(?:false\b|!\s*1\b)/,
];

/** Whether the text of an inline event handler cancels the event. The text is only read. */
export function cancelsEvent(handler: string): boolean {
  return CANCEL_PATTERNS.some((pattern) => pattern.test(handler));
}

/** The element around this one: its parent, or the host of the open shadow root it is in. */
function around(element: Element): Element | null {
  if (element.parentElement !== null) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

/**
 * The element whose inline `onpaste` cancels pasting into the field: the field itself or an
 * element around it, up to the page and across shadow roots, because the paste event goes up
 * through all of them. Null when there is none.
 */
export function pasteBlocker(field: Element): Element | null {
  for (let current: Element | null = field; current !== null; current = around(current)) {
    const handler = current.getAttribute('onpaste');
    if (handler !== null && cancelsEvent(handler)) return current;
  }
  return null;
}
