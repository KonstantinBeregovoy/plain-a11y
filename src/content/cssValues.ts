/** Reading declared CSS values, for the checks that read style sheets (TASK-34, TASK-49). */

import { parseAlpha, parseRgb } from './caret';

/** Reads one declared property of a rule, as `CSSStyleDeclaration.getPropertyValue` does. */
export type Declarations = (property: string) => string;

/** True for a length of zero: `0`, `0px`, `0.0em`. */
export function isZeroLength(value: string): boolean {
  return /^[+-]?0*\.?0+([a-z]+)?$/i.test(value.trim());
}

/** True for a color that cannot be seen: `transparent`, or any color with an alpha of 0. */
export function isTransparentColor(value: string): boolean {
  const text = value.trim().toLowerCase();
  if (text === 'transparent') return true;
  const hex = /^#([0-9a-f]{4}|[0-9a-f]{8})$/.exec(text)?.[1];
  if (hex !== undefined) return hex.length === 4 ? hex.endsWith('0') : hex.endsWith('00');
  const rgb = parseRgb(text);
  if (rgb !== null) return rgb.a === 0;
  return parseAlpha(text) === 0;
}

/** Declared values that draw nothing by themselves. */
export const EMPTY_VALUES: ReadonlySet<string> = new Set(['', 'none', 'initial', 'unset', 'inherit']);

/** True for a declared value that draws something: not empty, not none, not zero and not transparent. */
export function drawsWith(value: string): boolean {
  const text = value.trim().toLowerCase();
  return !EMPTY_VALUES.has(text) && !isZeroLength(text) && !isTransparentColor(text);
}

/** The sides of a box, as in `border-top-width`. */
export const SIDES: readonly string[] = ['top', 'right', 'bottom', 'left', 'block-start', 'block-end', 'inline-start', 'inline-end'];
