/**
 * Pure helpers for the field edge check (TASK-42): does a form field stand out from the
 * background around it by 3:1, through its own background, a border, an outline or a box
 * shadow drawn as a line? They work on computed style values, so they can be tested without
 * a browser. Colors are read as for the caret checks (`readColor` in `caret.ts`).
 */

import { contrastRatio, flatten, readColor, type ColorReader, type Rgba } from './caret';

/** The smallest contrast between the edge of a field and the background around it. */
export const MIN_FIELD_EDGE_CONTRAST = 3;

/** One line around a field as the browser computes it: a side of the border, or the outline. */
export interface Line {
  width: string;
  style: string;
  color: string;
}

/** The computed style of a field that can make its edge visible. */
export interface FieldLook {
  backgroundColor: string;
  backgroundImage: string;
  /** The four sides of the border: top, right, bottom, left. */
  borders: readonly Line[];
  borderImageSource: string;
  outline: Line;
  boxShadow: string;
}

/** One shadow of a computed `box-shadow`, lengths in pixels. */
export interface Shadow {
  color: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  inset: boolean;
}

/** Splits a value at a separator that is not inside parentheses. */
function splitOutside(value: string, isSeparator: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth === 0 && isSeparator(char)) {
      if (current.trim() !== '') parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim() !== '') parts.push(current.trim());
  return parts;
}

const LENGTH = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px)?$/;

/**
 * Reads a computed `box-shadow`: `none`, or shadows separated by commas, each with a color,
 * two to four lengths and maybe `inset`, in any order. Null for anything else.
 */
export function parseShadows(value: string): Shadow[] | null {
  if (value.trim() === 'none') return [];
  const shadows: Shadow[] = [];
  for (const part of splitOutside(value, (char) => char === ',')) {
    let inset = false;
    let color: string | null = null;
    const lengths: number[] = [];
    for (const token of splitOutside(part, (char) => /\s/.test(char))) {
      if (token === 'inset') inset = true;
      else if (LENGTH.test(token)) lengths.push(Number.parseFloat(token));
      else if (color === null) color = token;
      else return null;
    }
    const [x, y, blur = 0, spread = 0] = lengths;
    if (color === null || x === undefined || y === undefined || lengths.length > 4) return null;
    shadows.push({ color, x, y, blur, spread, inset });
  }
  return shadows;
}

/** True for a shadow that draws a sharp line: no blur, and a spread or an offset. */
export function isEdgeShadow(shadow: Shadow): boolean {
  return shadow.blur === 0 && (shadow.spread > 0 || shadow.x !== 0 || shadow.y !== 0);
}

/** True for a line the browser draws: a style other than none and a width above 0. */
function isDrawn(line: Line): boolean {
  return line.style !== 'none' && line.style !== 'hidden' && Number.parseFloat(line.width) > 0;
}

/**
 * Whether a field stands out from the background around it.
 * - `true`: its background, one side of its border, its outline or a sharp box shadow has a
 *   contrast of at least 3:1 with the surroundings.
 * - `false`: none of them has.
 * - `undefined`: cannot tell. The surroundings are unknown, or nothing passes and the field has
 *   a background image, a border image, or a color or shadow that cannot be read.
 */
export function fieldEdgeResult(look: FieldLook, surroundings: Rgba | null, reader?: ColorReader): boolean | undefined {
  if (surroundings === null) return undefined;
  const standsOut = (color: Rgba) => contrastRatio(color, surroundings) >= MIN_FIELD_EDGE_CONTRAST;
  let unknown = look.backgroundImage !== 'none';

  const own = readColor(look.backgroundColor, reader);
  const fill = own === null ? null : flatten(own, surroundings);
  if (fill === null) unknown = true;
  else if (standsOut(fill)) return true;
  const inside = fill ?? surroundings;

  // A line and what is under it where it is drawn.
  const lines: { color: string; under: Rgba }[] = [];
  if (look.borderImageSource === 'none') {
    for (const side of look.borders.filter(isDrawn)) lines.push({ color: side.color, under: inside });
  } else {
    unknown = true;
  }
  // `auto` is the browser's own focus ring, drawn in a color the page does not set.
  if (isDrawn(look.outline) && look.outline.style !== 'auto') {
    lines.push({ color: look.outline.color, under: surroundings });
  }
  const shadows = parseShadows(look.boxShadow);
  if (shadows === null) unknown = true;
  for (const shadow of (shadows ?? []).filter(isEdgeShadow)) {
    lines.push({ color: shadow.color, under: shadow.inset ? inside : surroundings });
  }

  for (const line of lines) {
    const color = readColor(line.color, reader);
    if (color === null) unknown = true;
    else if (standsOut(flatten(color, line.under))) return true;
  }
  return unknown ? undefined : false;
}
