/**
 * Helpers for the own check of buttons named only by the title inside an SVG icon (TASK-30).
 * Chrome and axe take the `<title>` of an SVG as its name, but screen readers do not all read
 * it when the SVG has no `role="img"`. A button whose only name comes from there needs a look.
 */

/** Elements the check looks at. */
export const BUTTON_SELECTOR = 'button, [role="button"]';

function attr(element: Element, name: string): string {
  return (element.getAttribute(name) ?? '').trim();
}

function isHidden(element: Element): boolean {
  return attr(element, 'aria-hidden') === 'true' || element.hasAttribute('hidden');
}

/** Hidden from screen readers by itself or by an ancestor up to (and with) the button. */
function isHiddenInside(element: Element, button: Element): boolean {
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    if (isHidden(current)) return true;
    if (current === button) return false;
  }
  return false;
}

/** The text of the elements an `aria-labelledby` points to. */
function labelledByText(element: Element): string {
  const ids = attr(element, 'aria-labelledby').split(/\s+/).filter(Boolean);
  const doc = element.ownerDocument;
  return ids
    .map((id) => (doc.getElementById(id)?.textContent ?? '').trim())
    .join(' ')
    .trim();
}

function isSvg(element: Element): boolean {
  return element.localName === 'svg';
}

function titleText(svg: Element): string {
  for (const child of Array.from(svg.children)) {
    if (child.localName === 'title') return (child.textContent ?? '').trim();
  }
  return '';
}

/**
 * The SVGs inside a button whose name would come only from their own `<title>`: no role, no
 * `aria-label`, no `aria-labelledby`, not hidden, and a non-empty title as a direct child.
 */
export function titledSvgs(button: Element): Element[] {
  return Array.from(button.querySelectorAll('svg')).filter(
    (svg) =>
      attr(svg, 'role') === '' &&
      attr(svg, 'aria-label') === '' &&
      attr(svg, 'aria-labelledby') === '' &&
      titleText(svg) !== '' &&
      !isHiddenInside(svg, button),
  );
}

/** Whether the content of an element gives a name, leaving out SVGs that only have a title. */
function contentHasName(element: Element): boolean {
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 && (child.textContent ?? '').trim() !== '') return true;
    if (!(child instanceof Element) || isHidden(child)) continue;
    if (attr(child, 'aria-label') !== '' || labelledByText(child) !== '') {
      // A named SVG without a role is the same risk as one with a title.
      if (!isSvg(child) || attr(child, 'role') !== '') return true;
      continue;
    }
    if (isSvg(child)) continue;
    if (child.localName === 'img' && attr(child, 'alt') !== '') return true;
    if (contentHasName(child)) return true;
  }
  return false;
}

/** Whether the button has a name from anything other than the title inside an SVG icon. */
export function hasOtherName(button: Element): boolean {
  if (attr(button, 'aria-label') !== '') return true;
  if (labelledByText(button) !== '') return true;
  if (attr(button, 'title') !== '') return true;
  if (button instanceof HTMLButtonElement) {
    for (const label of Array.from(button.labels)) {
      if ((label.textContent ?? '').trim() !== '') return true;
    }
  }
  return contentHasName(button);
}
