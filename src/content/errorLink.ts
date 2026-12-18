/**
 * Helpers for the own check of error texts (TASK-40). A field marked invalid should have a
 * visible error text linked to it, so that a screen reader says what is wrong and a person who
 * sees the page knows which text belongs to which field.
 */
import { isHidden } from './placeholder';

/** Elements the rule looks at; `isInvalidField` decides. */
export const ERROR_FIELD_SELECTOR = 'input, select, textarea, [role]';

/** Input types that are not fields a person fills in. */
const NOT_FIELD_INPUT_TYPES = new Set(['hidden', 'submit', 'reset', 'button', 'image']);

/** Roles of custom fields that can be marked invalid. */
const FIELD_ROLES = new Set([
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'spinbutton',
  'slider',
  'checkbox',
  'switch',
  'radiogroup',
]);

function attr(element: Element, name: string): string {
  return (element.getAttribute(name) ?? '').trim();
}

/**
 * A form field with `aria-invalid="true"`. Other values (`grammar`, `spelling`, unknown words)
 * are left out: the first two mark a spelling mistake, not a refused field, and axe-core already
 * reports unknown values.
 */
export function isInvalidField(node: Element): boolean {
  if (attr(node, 'aria-invalid').toLowerCase() !== 'true') return false;
  if (node instanceof HTMLInputElement) return !NOT_FIELD_INPUT_TYPES.has(node.type);
  if (node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement) return true;
  const role = attr(node, 'role').toLowerCase().split(/\s+/)[0] ?? '';
  return FIELD_ROLES.has(role);
}

/** Hidden by itself or by any element around it, also across the host of a shadow root. */
function isHiddenInTree(element: Element): boolean {
  for (let current: Element | null = element; current !== null; ) {
    if (isHidden(current)) return true;
    const parent: Element | null = current.parentElement;
    if (parent !== null) {
      current = parent;
    } else {
      const root = current.getRootNode();
      current = root instanceof ShadowRoot ? root.host : null;
    }
  }
  return false;
}

/** The elements an id list attribute points to, looked up in the same tree as the field. */
function linkedElements(field: Element, name: string): Element[] {
  const root = field.getRootNode();
  if (!(root instanceof Document || root instanceof ShadowRoot)) return [];
  return attr(field, name)
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => root.getElementById(id))
    .filter((target): target is HTMLElement => target !== null);
}

/**
 * The text of the elements linked to a field with `aria-describedby` or `aria-errormessage`
 * that exist, are not hidden and have text. Empty when no such element is linked.
 */
export function linkedErrorText(field: Element): string {
  return [...linkedElements(field, 'aria-describedby'), ...linkedElements(field, 'aria-errormessage')]
    .filter((target) => !isHiddenInTree(target))
    .map((target) => (target.textContent ?? '').trim())
    .filter(Boolean)
    .join(' ');
}
