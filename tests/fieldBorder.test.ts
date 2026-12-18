import { describe, expect, it } from 'vitest';
import type { ColorReader } from '../src/content/caret';
import { fieldEdgeResult, isEdgeShadow, parseShadows, type FieldLook, type Line } from '../src/content/fieldBorder';
import { OWN_RULE_IDS, OWN_RULES_SPEC } from '../src/content/ownRules';

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const DARK = { r: 26, g: 26, b: 26, a: 1 };
const CLEAR = 'rgba(0, 0, 0, 0)';
const NO_LINE: Line = { width: '0px', style: 'none', color: 'rgb(0, 0, 0)' };

/** Stands in for the canvas: knows a few modern colors, as Chromium 156 draws them. */
const fakeCanvas: ColorReader = (value) => {
  const known: Record<string, [number, number, number]> = {
    'oklch(0.9 0 0)': [226, 226, 226],
    'oklch(0.45 0 0)': [94, 94, 94],
  };
  const rgb = known[value];
  return rgb === undefined ? null : { r: rgb[0], g: rgb[1], b: rgb[2], a: 1 };
};

/** A field with the same line on all four sides. */
function field(line: Line, more: Partial<FieldLook> = {}): FieldLook {
  return {
    backgroundColor: 'rgb(255, 255, 255)',
    backgroundImage: 'none',
    borders: [line, line, line, line],
    borderImageSource: 'none',
    outline: NO_LINE,
    boxShadow: 'none',
    ...more,
  };
}

const solid = (color: string, width = '1px'): Line => ({ width, style: 'solid', color });

describe('parseShadows', () => {
  it('reads the computed forms of a box shadow', () => {
    expect(parseShadows('none')).toEqual([]);
    expect(parseShadows('rgb(0, 0, 0) 0px 0px 0px 1px')).toEqual([
      { color: 'rgb(0, 0, 0)', x: 0, y: 0, blur: 0, spread: 1, inset: false },
    ]);
    expect(parseShadows('rgb(0, 0, 0) 0px -1px 0px 0px inset')).toEqual([
      { color: 'rgb(0, 0, 0)', x: 0, y: -1, blur: 0, spread: 0, inset: true },
    ]);
    expect(parseShadows('inset 0px 0px 0px 1px rgba(0, 0, 0, 0.5)')?.[0]).toMatchObject({ inset: true, spread: 1 });
  });

  it('keeps commas and spaces inside a color function', () => {
    expect(parseShadows('oklch(0.45 0 0) 0px 0px 0px 1px, rgba(0, 0, 0, 0.2) 0px 1px 2px 0px')).toEqual([
      { color: 'oklch(0.45 0 0)', x: 0, y: 0, blur: 0, spread: 1, inset: false },
      { color: 'rgba(0, 0, 0, 0.2)', x: 0, y: 1, blur: 2, spread: 0, inset: false },
    ]);
  });

  it('gives null for anything it does not read', () => {
    expect(parseShadows('rgb(0, 0, 0) red 0px 0px')).toBeNull();
    expect(parseShadows('rgb(0, 0, 0) 1px')).toBeNull();
    expect(parseShadows('0px 0px 0px 1px')).toBeNull();
  });
});

describe('isEdgeShadow', () => {
  it('counts a sharp ring or line, not a soft shadow', () => {
    const shadow = { color: 'rgb(0, 0, 0)', x: 0, y: 0, blur: 0, spread: 0, inset: false };
    expect(isEdgeShadow({ ...shadow, spread: 1 })).toBe(true);
    expect(isEdgeShadow({ ...shadow, y: 1 })).toBe(true);
    expect(isEdgeShadow({ ...shadow, spread: 1, blur: 4 })).toBe(false);
    expect(isEdgeShadow(shadow)).toBe(false);
  });
});

describe('fieldEdgeResult', () => {
  it('fails a light gray border on white and passes a dark one', () => {
    // #dddddd on white is 1.36:1; #767676 is 4.54:1.
    expect(fieldEdgeResult(field(solid('rgb(221, 221, 221)')), WHITE)).toBe(false);
    expect(fieldEdgeResult(field(solid('rgb(118, 118, 118)')), WHITE)).toBe(true);
    // rgb(148, 148, 148) on white is 3.03:1, rgb(149, 149, 149) is 2.99:1.
    expect(fieldEdgeResult(field(solid('rgb(148, 148, 148)')), WHITE)).toBe(true);
    expect(fieldEdgeResult(field(solid('rgb(149, 149, 149)')), WHITE)).toBe(false);
  });

  it('fails a field with no border and the background of the page', () => {
    expect(fieldEdgeResult(field(NO_LINE), WHITE)).toBe(false);
    expect(fieldEdgeResult(field(NO_LINE, { backgroundColor: CLEAR }), WHITE)).toBe(false);
  });

  it('passes a filled field whose background stands out', () => {
    expect(fieldEdgeResult(field(NO_LINE, { backgroundColor: 'rgb(118, 118, 118)' }), WHITE)).toBe(true);
    // A see-through fill is mixed with the page first: 50% black on white is rgb(127.5, …), 4:1.
    expect(fieldEdgeResult(field(NO_LINE, { backgroundColor: 'rgba(0, 0, 0, 0.5)' }), WHITE)).toBe(true);
    expect(fieldEdgeResult(field(NO_LINE, { backgroundColor: 'rgba(0, 0, 0, 0.1)' }), WHITE)).toBe(false);
  });

  it('is enough with one side, so an underline field with a dark line passes', () => {
    const underline = (color: string): FieldLook => ({
      ...field(NO_LINE, { backgroundColor: CLEAR }),
      borders: [NO_LINE, NO_LINE, solid(color, '2px'), NO_LINE],
    });
    expect(fieldEdgeResult(underline('rgb(118, 118, 118)'), WHITE)).toBe(true);
    expect(fieldEdgeResult(underline('rgb(221, 221, 221)'), WHITE)).toBe(false);
  });

  it('does not count a side that is not drawn', () => {
    expect(fieldEdgeResult(field({ width: '0px', style: 'solid', color: 'rgb(0, 0, 0)' }), WHITE)).toBe(false);
    expect(fieldEdgeResult(field({ width: '1px', style: 'hidden', color: 'rgb(0, 0, 0)' }), WHITE)).toBe(false);
  });

  it('mixes a see-through border with the field background', () => {
    expect(fieldEdgeResult(field(solid('rgba(0, 0, 0, 0.6)')), WHITE)).toBe(true);
    expect(fieldEdgeResult(field(solid('rgba(0, 0, 0, 0.1)')), WHITE)).toBe(false);
  });

  it('measures modern colors through the reader, and cannot tell without it', () => {
    expect(fieldEdgeResult(field(solid('oklch(0.9 0 0)')), WHITE, fakeCanvas)).toBe(false);
    expect(fieldEdgeResult(field(solid('oklch(0.45 0 0)')), WHITE, fakeCanvas)).toBe(true);
    expect(fieldEdgeResult(field(solid('oklch(0.45 0 0)')), WHITE)).toBeUndefined();
  });

  it('measures against a dark page', () => {
    // A field in the page color with a #333333 border on #1a1a1a: 1.35:1. A #aaaaaa border: 7.4:1.
    const dark = { backgroundColor: 'rgb(26, 26, 26)' };
    expect(fieldEdgeResult(field(solid('rgb(51, 51, 51)'), dark), DARK)).toBe(false);
    expect(fieldEdgeResult(field(solid('rgb(170, 170, 170)'), dark), DARK)).toBe(true);
  });

  it('counts a sharp box shadow as a border, and not a soft one', () => {
    const ring = field(NO_LINE, { boxShadow: 'rgb(118, 118, 118) 0px 0px 0px 1px' });
    const insetLine = field(NO_LINE, { boxShadow: 'rgb(118, 118, 118) 0px -1px 0px 0px inset' });
    const soft = field(NO_LINE, { boxShadow: 'rgba(0, 0, 0, 0.3) 0px 2px 8px 0px' });
    expect(fieldEdgeResult(ring, WHITE)).toBe(true);
    expect(fieldEdgeResult(insetLine, WHITE)).toBe(true);
    expect(fieldEdgeResult(soft, WHITE)).toBe(false);
  });

  it('counts an outline drawn at rest, but not the browser focus ring', () => {
    expect(fieldEdgeResult(field(NO_LINE, { outline: solid('rgb(118, 118, 118)') }), WHITE)).toBe(true);
    expect(fieldEdgeResult(field(NO_LINE, { outline: { width: '1px', style: 'auto', color: 'rgb(0, 0, 0)' } }), WHITE)).toBe(
      false,
    );
  });

  it('cannot tell when the surroundings are unknown', () => {
    expect(fieldEdgeResult(field(solid('rgb(0, 0, 0)')), null)).toBeUndefined();
  });

  it('cannot tell when nothing passes and part of the edge cannot be read', () => {
    const pale = solid('rgb(221, 221, 221)');
    // A select with its arrow as a background image.
    expect(fieldEdgeResult(field(pale, { backgroundImage: 'url("arrow.svg")' }), WHITE)).toBeUndefined();
    expect(fieldEdgeResult(field(pale, { borderImageSource: 'linear-gradient(red, blue)' }), WHITE)).toBeUndefined();
    expect(fieldEdgeResult(field(pale, { boxShadow: 'something odd' }), WHITE)).toBeUndefined();
    // But a clear edge still passes.
    expect(fieldEdgeResult(field(solid('rgb(0, 0, 0)'), { backgroundImage: 'url("arrow.svg")' }), WHITE)).toBe(true);
  });

  it('does not count the border color when a border image replaces it', () => {
    expect(
      fieldEdgeResult(field(solid('rgb(0, 0, 0)'), { borderImageSource: 'url("frame.png")' }), WHITE),
    ).toBeUndefined();
  });
});

describe('the field border rule (TASK-42)', () => {
  it('is an own rule, review-only, with the non-text contrast tags', () => {
    expect(OWN_RULE_IDS).toContain('plain-field-border-contrast');
    const rule = (OWN_RULES_SPEC.rules ?? []).find((item) => item.id === 'plain-field-border-contrast');
    expect(rule?.reviewOnFail).toBe(true);
    expect(rule?.tags).toEqual(['plain-a11y', 'wcag21aa', 'wcag1411']);
    expect(rule?.metadata?.helpUrl).toBe('https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html');
  });
});
