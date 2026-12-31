/**
 * Helpers for the own check of a label around several controls (TASK-50). A `<label>` names only
 * one control: the one in its `for`, or else the first one inside it. axe accepts the label
 * around a field as its name even when the label belongs to another control, so a second field
 * in the same label can have no name while axe says nothing.
 */

import { isPlaceholderField, ownName } from './placeholder';

/** Controls a label can name. A hidden input is not one of them. */
const LABELABLE_SELECTOR = 'button, input:not([type="hidden" i]), meter, output, progress, select, textarea';

/** Inputs that are buttons: their name comes from their own value or picture. */
const BUTTON_TYPES = new Set(['button', 'image', 'reset', 'submit', 'hidden']);

function isFormField(node: Element): node is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  if (node instanceof HTMLInputElement) return !BUTTON_TYPES.has(node.type) && !node.disabled;
  return (node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement) && !node.disabled;
}

/**
 * A field inside a `<label>` that holds more than one control and belongs to another one of them.
 * A field named only by its placeholder is left to `plain-placeholder-label`, so one field gives
 * one item.
 */
export function isSharedLabelField(node: Element): boolean {
  if (!isFormField(node)) return false;
  const label = node.closest('label');
  if (label === null || label.control === node) return false;
  if (label.querySelectorAll(LABELABLE_SELECTOR).length < 2) return false;
  return !(isPlaceholderField(node) && ownName(node) === '');
}

/** Whether the field has a name anyway: another label, `aria-label`, `aria-labelledby` or `title`. */
export function hasNameOfItsOwn(field: Element): boolean {
  if (ownName(field) !== '') return true;
  // `ownName` reads the labels of inputs and text areas only.
  if (!(field instanceof HTMLSelectElement)) return false;
  return Array.from(field.labels).some((label) => (label.textContent ?? '').trim() !== '');
}
