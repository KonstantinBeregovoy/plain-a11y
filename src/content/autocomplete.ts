/**
 * Helpers for the own checks of password and sign-in fields (TASK-33). Without the right
 * `autocomplete` word, password managers cannot fill these fields or offer to save the password.
 * axe's `autocomplete-valid` only looks at fields that already have the attribute.
 */

/** The words of `autocomplete` that say what a password field is for. */
export const PASSWORD_PURPOSES: readonly string[] = ['current-password', 'new-password', 'one-time-code'];

/** Input types that can hold the sign-in name. */
const NAME_INPUT_TYPES = new Set(['text', 'email', 'tel']);

/** The words of the `autocomplete` attribute, in lower case. */
export function autocompleteWords(field: Element): string[] {
  return (field.getAttribute('autocomplete') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
}

export function isPasswordField(node: Element): boolean {
  return node instanceof HTMLInputElement && node.type === 'password' && !node.disabled;
}

/** Whether a password field says what it is for. */
export function hasPasswordPurpose(field: Element): boolean {
  return autocompleteWords(field).some((word) => PASSWORD_PURPOSES.includes(word));
}

/** The inputs of the same form, in order; for a field with no form, the inputs with no form. */
function inputsOfSameForm(field: HTMLInputElement): HTMLInputElement[] {
  if (field.form !== null) {
    return Array.from(field.form.elements).filter((element) => element instanceof HTMLInputElement);
  }
  return Array.from(field.ownerDocument.querySelectorAll('input')).filter((input) => input.form === null);
}

/**
 * Whether a field is the sign-in name: a text, email or telephone input that comes right before
 * a password field in the same form. Other kinds of inputs in between (a checkbox, a hidden
 * input) are skipped; another text field in between means it is not the name.
 */
export function isSignInName(node: Element): boolean {
  if (!(node instanceof HTMLInputElement) || node.disabled || !NAME_INPUT_TYPES.has(node.type)) return false;
  const inputs = inputsOfSameForm(node);
  for (const next of inputs.slice(inputs.indexOf(node) + 1)) {
    if (next.type === 'password') return true;
    if (NAME_INPUT_TYPES.has(next.type)) return false;
  }
  return false;
}

/** Whether the sign-in name field says it is the user name. */
export function hasUsernamePurpose(field: Element): boolean {
  return autocompleteWords(field).includes('username');
}

/** Input types that say by themselves that the field asks for contact details (TASK-50). */
const CONTACT_INPUT_TYPES = new Set(['email', 'tel']);

/**
 * An email or telephone field a person can type into. The sign-in name before a password is left
 * out: `plain-username-autocomplete` asks for `username` there, so one field gives one item.
 */
export function isContactField(node: Element): boolean {
  if (!(node instanceof HTMLInputElement) || node.disabled || node.readOnly) return false;
  return CONTACT_INPUT_TYPES.has(node.type) && !isSignInName(node);
}

/**
 * Whether a field says what the browser may fill in: any word of `autocomplete` other than `on`
 * and `off`. A word that does not exist is axe's `autocomplete-valid` to report.
 */
export function hasContactPurpose(field: Element): boolean {
  return autocompleteWords(field).some((word) => word !== 'on' && word !== 'off');
}
