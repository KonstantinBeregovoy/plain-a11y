/**
 * Helpers for the own checks of placeholders (TASK-32). axe accepts a placeholder as the name
 * of a field, but the placeholder disappears as soon as the person types, so a field named only
 * by it, or a format given only in it, needs a look.
 */

/** Input types where a placeholder is shown. Search fields are left out on purpose. */
const PLACEHOLDER_INPUT_TYPES = new Set(['text', 'email', 'url', 'tel', 'password', 'number']);

function attr(element: Element, name: string): string {
  return (element.getAttribute(name) ?? '').trim();
}

/** Hidden by an attribute or by its own style. */
export function isHidden(element: Element): boolean {
  if (attr(element, 'aria-hidden') === 'true' || element.hasAttribute('hidden')) return true;
  const view = element.ownerDocument.defaultView;
  if (view === null) return false;
  const style = view.getComputedStyle(element);
  return style.display === 'none' || style.visibility === 'hidden';
}

/** The text of the elements that an id list attribute (`aria-labelledby`, `aria-describedby`) points to. */
function referencedText(element: Element, name: string, skipHidden: boolean): string {
  const doc = element.ownerDocument;
  return attr(element, name)
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => doc.getElementById(id))
    .filter((target): target is HTMLElement => target !== null && !(skipHidden && isHidden(target)))
    .map((target) => (target.textContent ?? '').trim())
    .join(' ')
    .trim();
}

function isSearchField(field: Element): boolean {
  return attr(field, 'role') === 'searchbox' || field.closest('search, [role="search"]') !== null;
}

/**
 * A text field with a non-empty placeholder: an input of a text-like type (or with no type)
 * or a text area, enabled, and not a search field.
 */
export function isPlaceholderField(node: Element): boolean {
  let enabled: boolean;
  if (node instanceof HTMLInputElement) {
    enabled = PLACEHOLDER_INPUT_TYPES.has(node.type) && !node.disabled;
  } else if (node instanceof HTMLTextAreaElement) {
    enabled = !node.disabled;
  } else {
    return false;
  }
  return enabled && attr(node, 'placeholder') !== '' && !isSearchField(node);
}

/**
 * The name of a field from anything other than its placeholder: the text of its labels,
 * `aria-label`, `aria-labelledby`, `title`. Empty when the placeholder is the only name.
 */
export function ownName(field: Element): string {
  const parts: string[] = [attr(field, 'aria-label'), referencedText(field, 'aria-labelledby', false), attr(field, 'title')];
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    for (const label of Array.from(field.labels ?? [])) parts.push((label.textContent ?? '').trim());
  }
  return parts.filter(Boolean).join(' ');
}

/** Two or more parts like “DD”, “MM”, “YYYY” joined by `/`, `.`, `-` or `:`, in any alphabet. */
function hasMask(text: string): boolean {
  const words = text.replace(/\s*([/.:-])\s*/gu, '$1').split(/\s+/u);
  return words.some((word) => {
    // Brackets and punctuation around a mask, as in “Expiry date (MM/YY)”, do not count.
    const parts = word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').split(/[/.:-]/u);
    return (
      parts.length >= 2 &&
      parts.every((part) => /^(\p{L})\1*$/u.test(part)) &&
      parts.some((part) => part.length >= 2)
    );
  });
}

/**
 * Whether a text looks like a format or a rule, read by its shape and not by its words, so that
 * it works in any language: a digit (“At least 8 characters”, “12/05/1990”), a mask (“DD/MM/YYYY”,
 * “hh:mm”), or a run of filler characters (“___”, “###”, “XXXX”). A rule written only in words
 * is missed; a number that is not a rule (“Address line 2”) asks for a review that was not needed.
 */
export function looksLikeHint(text: string): boolean {
  if (/\p{Nd}/u.test(text)) return true;
  if (/_{2,}|#{2,}|X{3,}|x{3,}/u.test(text)) return true;
  return hasMask(text);
}

/** Whether the format is also given outside the placeholder: in a linked visible hint, or in the label. */
export function hintGivenElsewhere(field: Element): boolean {
  if (referencedText(field, 'aria-describedby', true) !== '') return true;
  return looksLikeHint(ownName(field));
}
