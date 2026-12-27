/**
 * What is left of a style in forced colors (TASK-49): contrast themes in Windows, or own colors
 * in Firefox. The browser then removes box shadows and gradients and replaces the colors of
 * texts, backgrounds, borders and outlines with a few system colors. So a line stays, and a
 * transparent one even becomes visible, while a shadow or a tint is gone.
 *
 * Pure helpers on declared and computed values, so they can be tested without a browser.
 * What they say was compared with Chromium 156 and Firefox 163 (`tests/e2e/forcedColors.spec.ts`).
 */

import { drawsWith, EMPTY_VALUES, isTransparentColor, isZeroLength, SIDES, type Declarations } from './cssValues';

/** Conditions that are true and false on every screen, put in place of the forced colors ones. */
const ALWAYS = '(min-width: 0px)';
const NEVER = '(min-width: 1000000px)';

/** The same media query as it would answer with forced colors on; unchanged when it does not ask about them. */
export function forcedMediaQuery(text: string): string {
  return text
    .replace(/\(\s*forced-colors\s*(?::\s*active\s*)?\)/gi, ALWAYS)
    .replace(/\(\s*forced-colors\s*:\s*none\s*\)/gi, NEVER);
}

const SYSTEM_COLORS = new Set([
  'accentcolor',
  'accentcolortext',
  'activetext',
  'buttonborder',
  'buttonface',
  'buttontext',
  'canvas',
  'canvastext',
  'field',
  'fieldtext',
  'graytext',
  'highlight',
  'highlighttext',
  'linktext',
  'mark',
  'marktext',
  'selecteditem',
  'selecteditemtext',
  'visitedtext',
]);

/** True for a system color such as `Highlight`: forced colors leave it as the page wrote it. */
export function isSystemColor(value: string): boolean {
  return SYSTEM_COLORS.has(value.trim().toLowerCase());
}

function hasVariable(value: string): boolean {
  return /var\(/i.test(value);
}

/** True for a declared line style that is drawn. */
function isLineStyle(value: string): boolean {
  const text = value.trim().toLowerCase();
  return !EMPTY_VALUES.has(text) && text !== 'hidden';
}

/** True when a rule draws an outline. Its color does not matter: a transparent one becomes visible. */
function drawsOutline(get: Declarations): boolean {
  const width = get('outline-width');
  return hasVariable(get('outline')) || (isLineStyle(get('outline-style')) && (width === '' || !isZeroLength(width)));
}

/**
 * True when a rule takes the outline away in forced colors too: no style or no width. A style with
 * a transparent color counts as well: written without a focus state, it is a line that is always
 * there in forced colors, so it does not show focus. A transparent color alone does not count:
 * the browser's own outline comes back in a system color.
 */
export function removesForcedOutline(get: Declarations): boolean {
  const style = get('outline-style').trim().toLowerCase();
  const width = get('outline-width');
  if (style === 'none' || (width !== '' && isZeroLength(width))) return true;
  return isLineStyle(style) && isTransparentColor(get('outline-color'));
}

/** True when a rule switches forced colors off for an element. */
export function optsOutOfForcedColors(get: Declarations): boolean {
  return get('forced-color-adjust').trim().toLowerCase() === 'none';
}

/** One side of a border as a rule sets it; an empty string for a part it does not set. */
export interface BorderLine {
  side: string;
  width: string;
  style: string;
}

/** The border lines a rule draws or changes by width or style. A color alone is not a line. */
function borderLines(get: Declarations): BorderLine[] {
  return SIDES.map((side) => ({
    side,
    width: get(`border-${side}-width`).trim().toLowerCase(),
    style: get(`border-${side}-style`).trim().toLowerCase(),
  })).filter(
    ({ width, style }) =>
      (width !== '' || style !== '') && (width === '' || drawsWith(width)) && (style === '' || isLineStyle(style)),
  );
}

/** Border shorthands that can set a width or a style; with `var()` their value is unknown. */
const BORDER_LINE_SHORTHANDS = [
  'border',
  'border-style',
  'border-width',
  'border-block',
  'border-inline',
  ...SIDES.map((side) => `border-${side}`),
];

/**
 * What is left in forced colors of the sign a focus rule draws:
 * - `certain`: an outline (also a transparent one), an underline, an image, a system color, or a
 *   shorthand with `var()` that may hold one of them;
 * - border lines: they are a sign only where the border is different without focus;
 * - null: nothing. A box shadow, a gradient, a background color and a border color are gone,
 *   whatever a variable in them holds.
 */
export function forcedFocusSign(get: Declarations): 'certain' | BorderLine[] | null {
  if (drawsOutline(get)) return 'certain';
  if (drawsWith(get('text-decoration-line'))) return 'certain';
  if (/url\(|image\(|image-set\(|var\(/i.test(get('background-image'))) return 'certain';
  if (isSystemColor(get('background-color'))) return 'certain';
  if (SIDES.some((side) => isSystemColor(get(`border-${side}-color`)))) return 'certain';
  if (['background', 'text-decoration', ...BORDER_LINE_SHORTHANDS].some((name) => hasVariable(get(name)))) return 'certain';
  const lines = borderLines(get);
  return lines.length === 0 ? null : lines;
}

/** True when a rule draws a border or an outline, for the edge of a form field. */
export function drawsForcedLine(get: Declarations): boolean {
  return (
    drawsOutline(get) || borderLines(get).length > 0 || BORDER_LINE_SHORTHANDS.some((name) => hasVariable(get(name)))
  );
}

const NAMED_WIDTHS: Readonly<Record<string, number>> = { thin: 1, medium: 3, thick: 5 };

/** A declared width in pixels, or null when it is in another unit. */
function widthInPixels(value: string): number | null {
  const named = NAMED_WIDTHS[value];
  if (named !== undefined) return named;
  return /^\d*\.?\d+px$/.test(value) ? Number.parseFloat(value) : null;
}

/**
 * True when border lines of a focus rule make the border of an element different from what it
 * is without focus: another width or style. The same line in another color is no change in
 * forced colors. A width that cannot be compared counts as a change.
 */
export function borderChanges(lines: readonly BorderLine[], current: Declarations): boolean {
  return lines.some(({ side, width, style }) => {
    const currentStyle = current(`border-${side}-style`);
    if (style !== '' && style !== currentStyle) return true;
    // Only a width is set, and there is no line to make wider.
    if (!isLineStyle(currentStyle)) return false;
    if (width === '') return false;
    const pixels = widthInPixels(width);
    // Browsers round widths to whole device pixels, so a small difference is the same line.
    return pixels === null || Math.abs(pixels - Number.parseFloat(current(`border-${side}-width`))) >= 0.5;
  });
}
