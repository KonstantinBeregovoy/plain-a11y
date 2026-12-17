/**
 * Pure helpers for the caret checks (TASK-28, TASK-35). They work on computed style values,
 * so they can be tested without a browser. Colors other than `rgb()` and `rgba()` are read
 * through a `ColorReader` that the content script gives (a 1×1 canvas).
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** The smallest contrast between the caret and the field background (non-text contrast). */
export const MIN_CARET_CONTRAST = 3;

/**
 * Reads a computed color: `rgb(r, g, b)` or `rgba(r, g, b, a)`, which is what browsers
 * return for `caret-color`, `color` and `background-color`. Anything else gives null.
 */
export function parseRgb(value: string): Rgba | null {
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
    value.trim(),
  );
  if (match === null) return null;
  const [, r, g, b, alpha] = match;
  if (r === undefined || g === undefined || b === undefined) return null;
  let a = 1;
  if (alpha !== undefined) {
    a = alpha.endsWith('%') ? Number(alpha.slice(0, -1)) / 100 : Number(alpha);
  }
  return { r: Number(r), g: Number(g), b: Number(b), a };
}

/**
 * Reads the alpha of a color written as a function, from the text after `/`:
 * `color(srgb 0 0 0 / 0)`, `oklch(0.5 0.1 30 / 50%)`. No `/` means opaque.
 * Null for anything that is not a single color function.
 */
export function parseAlpha(value: string): number | null {
  const match = /^[a-z-]+\(([^()]*)\)$/i.exec(value.trim());
  if (match === null) return null;
  const inside = match[1] ?? '';
  const slash = inside.lastIndexOf('/');
  if (slash === -1) return 1;
  const alpha = inside.slice(slash + 1).trim();
  if (!/^[\d.]+%?$/.test(alpha)) return null;
  return alpha.endsWith('%') ? Number(alpha.slice(0, -1)) / 100 : Number(alpha);
}

/** Turns any color the browser knows into sRGB, or null. In the browser: a 1×1 canvas. */
export type ColorReader = (value: string) => Rgba | null;

/**
 * Reads a computed color: `rgb()` and `rgba()` as text, any other form through the reader,
 * with the alpha taken from the text, so that it does not depend on canvas rounding.
 */
export function readColor(value: string, reader?: ColorReader): Rgba | null {
  const rgb = parseRgb(value);
  if (rgb !== null) return rgb;
  const alpha = parseAlpha(value);
  const read = reader?.(value) ?? null;
  if (alpha === null || read === null) return null;
  return { ...read, a: alpha };
}

/** Puts a color with transparency over an opaque one. */
export function flatten(top: Rgba, bottom: Rgba): Rgba {
  const mix = (front: number, back: number) => front * top.a + back * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgba): number {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** The contrast ratio of two opaque colors, from 1 to 21. */
export function contrastRatio(first: Rgba, second: Rgba): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

function sameColor(first: Rgba, second: Rgba): boolean {
  return first.r === second.r && first.g === second.g && first.b === second.b && first.a === second.a;
}

/** The background of one element as the browser computes it. */
export interface BackgroundLayer {
  backgroundColor: string;
  backgroundImage: string;
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/**
 * The color behind a field: the backgrounds of the field and its parents, from the field
 * outwards, mixed until one is opaque; white when none is. Null when it cannot be known:
 * a background image or gradient, or a color in a format we do not read.
 */
export function backgroundBehind(layers: readonly BackgroundLayer[], reader?: ColorReader): Rgba | null {
  const colors: Rgba[] = [];
  for (const layer of layers) {
    if (layer.backgroundImage !== 'none') return null;
    const color = readColor(layer.backgroundColor, reader);
    if (color === null) return null;
    if (color.a === 0) continue;
    colors.push(color);
    if (color.a === 1) break;
  }
  return colors.reduceRight<Rgba>((under, color) => flatten(color, under), WHITE);
}

/**
 * True when the caret is fully transparent, so nobody can see where the text goes.
 * Only the alpha matters, so any color function is read without a canvas.
 */
export function isCaretHidden(caretColor: string): boolean {
  return (parseRgb(caretColor)?.a ?? parseAlpha(caretColor)) === 0;
}

/**
 * Whether a caret with its own color stands out from the field background.
 * - `true`: fine, or not our case (no own color: the text contrast rule covers it;
 *   a hidden caret: the hidden caret rule covers it).
 * - `false`: the contrast is below 3:1.
 * - `undefined`: cannot tell (unknown color format or background).
 */
export function caretContrastResult(
  caretColor: string,
  textColor: string,
  background: Rgba | null,
  reader?: ColorReader,
): boolean | undefined {
  if (caretColor.trim() === textColor.trim()) return true;
  const caret = readColor(caretColor, reader);
  const text = readColor(textColor, reader);
  if (caret === null || text === null) return undefined;
  if (caret.a === 0 || sameColor(caret, text)) return true;
  if (background === null) return undefined;
  const seen = caret.a < 1 ? flatten(caret, background) : caret;
  return contrastRatio(seen, background) >= MIN_CARET_CONTRAST;
}

/** One keyframe as `getKeyframes()` gives it: property names in camel case. */
export type Keyframe = Readonly<Record<string, unknown>>;

/**
 * True when one of the running animations of a field changes the caret color.
 * `caret-animation: manual` alone only stops the blinking and is fine; an animation of
 * another property does not touch the caret.
 */
export function animatesCaretColor(animations: readonly (readonly Keyframe[])[]): boolean {
  return animations.some((keyframes) => {
    const values = new Set(keyframes.filter((frame) => 'caretColor' in frame).map((frame) => String(frame.caretColor)));
    return values.size > 1;
  });
}

/**
 * True when the caret stays transparent: its computed color is transparent and no running
 * animation changes it. The computed color is the current frame of an animation, so a caret
 * that blinks to transparent would look hidden in half of the checks; such a field is left
 * to the animation rule (TASK-36).
 */
export function isCaretAlwaysHidden(caretColor: string, animations: readonly (readonly Keyframe[])[]): boolean {
  return isCaretHidden(caretColor) && !animatesCaretColor(animations);
}
