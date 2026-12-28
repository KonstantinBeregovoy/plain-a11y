import { describe, expect, it } from 'vitest';
import type { Declarations } from '../src/content/cssValues';
import { hasLine, type FieldLook } from '../src/content/fieldBorder';
import {
  borderChanges,
  drawsForcedLine,
  forcedFocusSign,
  forcedMediaQuery,
  isSystemColor,
  optsOutOfForcedColors,
  removesForcedOutline,
} from '../src/content/forcedColors';
import { OWN_RULE_IDS, OWN_RULES_SPEC } from '../src/content/ownRules';
import { wcagCriteria } from '../src/report/violations';

/** Declared values of one rule, as `getPropertyValue` gives them: '' for what is not set. */
function rule(values: Record<string, string>): Declarations {
  return (property) => values[property] ?? '';
}

describe('media queries in forced colors (TASK-49)', () => {
  it('answers the forced colors conditions and leaves the others alone', () => {
    expect(forcedMediaQuery('(forced-colors: active)')).toBe('(min-width: 0px)');
    expect(forcedMediaQuery('(forced-colors)')).toBe('(min-width: 0px)');
    expect(forcedMediaQuery('(forced-colors: none)')).toBe('(min-width: 1000000px)');
    expect(forcedMediaQuery('screen and (FORCED-COLORS:active) and (max-width: 600px)')).toBe(
      'screen and (min-width: 0px) and (max-width: 600px)',
    );
    expect(forcedMediaQuery('not all and (forced-colors: active)')).toBe('not all and (min-width: 0px)');
    expect(forcedMediaQuery('(prefers-color-scheme: dark)')).toBe('(prefers-color-scheme: dark)');
  });
});

describe('what is left of a focus sign in forced colors (TASK-49)', () => {
  it('loses shadows, gradients, background colors and border colors, also from a variable', () => {
    const rules: Record<string, string>[] = [
      { 'box-shadow': '0 0 0 3px #1a4fb4' },
      { 'box-shadow': '0 0 0 3px Highlight' },
      { 'box-shadow': 'var(--ring)' },
      { 'background-color': '#fde68a' },
      { 'background-color': 'var(--tint)' },
      { 'background-image': 'linear-gradient(red, blue)' },
      { 'border-top-color': '#1a4fb4', 'border-bottom-color': '#1a4fb4' },
      { 'border-color': 'var(--accent)' },
      { 'outline-style': 'none', 'box-shadow': '0 0 0 3px #1a4fb4' },
      { 'outline-style': 'solid', 'outline-width': '0px' },
    ];
    for (const values of rules) {
      expect(forcedFocusSign(rule(values)), JSON.stringify(values)).toBeNull();
    }
  });

  it('keeps an outline of any color, an underline, an image and a system color', () => {
    const rules: Record<string, string>[] = [
      { 'outline-style': 'solid', 'outline-width': '2px', 'outline-color': 'transparent' },
      { 'outline-style': 'auto' },
      { 'text-decoration-line': 'underline' },
      { 'background-image': 'url("ring.svg")' },
      { 'background-image': 'linear-gradient(red, blue), url("ring.svg")' },
      { 'background-color': 'Highlight' },
      { 'border-left-color': 'highlight' },
    ];
    for (const values of rules) {
      expect(forcedFocusSign(rule(values)), JSON.stringify(values)).toBe('certain');
    }
  });

  it('keeps a shorthand with var() that may hold a line, an underline or an image', () => {
    for (const property of ['outline', 'border', 'border-bottom', 'border-width', 'background', 'text-decoration']) {
      expect(forcedFocusSign(rule({ [property]: 'var(--sign)' })), property).toBe('certain');
    }
  });

  it('gives the border lines a rule sets, to compare them with the element', () => {
    expect(forcedFocusSign(rule({ 'border-bottom-width': '2px', 'border-bottom-style': 'solid' }))).toEqual([
      { side: 'bottom', width: '2px', style: 'solid' },
    ]);
    expect(forcedFocusSign(rule({ 'border-top-width': '0px', 'border-top-style': 'none' }))).toBeNull();
  });
});

describe('borders with and without focus (TASK-49)', () => {
  const current = rule({ 'border-top-width': '2px', 'border-top-style': 'solid', 'border-left-width': '0px', 'border-left-style': 'none' });

  it('is no change when only the color differs', () => {
    expect(borderChanges([{ side: 'top', width: '2px', style: 'solid' }], current)).toBe(false);
    expect(borderChanges([{ side: 'top', width: '', style: 'solid' }], current)).toBe(false);
    expect(borderChanges([{ side: 'left', width: '2px', style: '' }], current)).toBe(false);
  });

  it('is a change with a new line, another width or another style', () => {
    expect(borderChanges([{ side: 'left', width: '2px', style: 'solid' }], current)).toBe(true);
    expect(borderChanges([{ side: 'top', width: '4px', style: '' }], current)).toBe(true);
    expect(borderChanges([{ side: 'top', width: 'thick', style: 'solid' }], current)).toBe(true);
    expect(borderChanges([{ side: 'top', width: '2px', style: 'dashed' }], current)).toBe(true);
    expect(borderChanges([{ side: 'top', width: '0.2em', style: 'solid' }], current)).toBe(true);
  });
});

describe('outlines, own colors and lines (TASK-49)', () => {
  it('takes the outline away with no style or no width, or draws it always when it is transparent', () => {
    expect(removesForcedOutline(rule({ 'outline-style': 'none' }))).toBe(true);
    expect(removesForcedOutline(rule({ 'outline-width': '0px' }))).toBe(true);
    expect(removesForcedOutline(rule({ 'outline-style': 'solid', 'outline-width': '2px', 'outline-color': 'transparent' }))).toBe(true);
  });

  it('does not take it away with a transparent color alone: the outline of the browser comes back', () => {
    expect(removesForcedOutline(rule({ 'outline-color': 'transparent' }))).toBe(false);
    expect(removesForcedOutline(rule({ 'outline-style': 'solid', 'outline-width': '2px', 'outline-color': 'red' }))).toBe(false);
    expect(removesForcedOutline(rule({}))).toBe(false);
  });

  it('knows forced-color-adjust: none and system colors', () => {
    expect(optsOutOfForcedColors(rule({ 'forced-color-adjust': 'none' }))).toBe(true);
    expect(optsOutOfForcedColors(rule({ 'forced-color-adjust': 'auto' }))).toBe(false);
    expect(isSystemColor(' CanvasText ')).toBe(true);
    expect(isSystemColor('canvas-text')).toBe(false);
  });

  it('sees a border or an outline as the edge of a field, not a background or a border color', () => {
    expect(drawsForcedLine(rule({ 'border-top-width': '1px', 'border-top-style': 'solid' }))).toBe(true);
    expect(drawsForcedLine(rule({ 'outline-style': 'solid' }))).toBe(true);
    expect(drawsForcedLine(rule({ border: '1px solid var(--line)' }))).toBe(true);
    expect(drawsForcedLine(rule({ 'background-color': 'Field', 'border-top-color': 'red' }))).toBe(false);
  });
});

describe('the edge of a field (TASK-49)', () => {
  const none = { width: '0px', style: 'none', color: 'rgb(0, 0, 0)' };
  const look = (more: Partial<FieldLook>): FieldLook => ({
    backgroundColor: 'rgb(85, 85, 85)',
    borders: [none, none, none, none],
    borderImageSource: 'none',
    outline: none,
    boxShadow: 'rgb(0, 0, 0) 0px 0px 0px 1px',
    ...more,
  });
  const clear = { width: '1px', style: 'solid', color: 'rgba(0, 0, 0, 0)' };

  it('is a line of any color on one side, not a fill, a shadow or the focus ring of the browser', () => {
    expect(hasLine(look({}))).toBe(false);
    expect(hasLine(look({ borders: [none, none, clear, none] }))).toBe(true);
    expect(hasLine(look({ outline: clear }))).toBe(true);
    expect(hasLine(look({ outline: { ...clear, style: 'auto' } }))).toBe(false);
    expect(hasLine(look({ outline: { ...clear, width: '0px' } }))).toBe(false);
  });
});

describe('the forced colors rules (TASK-49)', () => {
  it('only ask for a review and name no success criterion', () => {
    for (const id of ['plain-focus-forced-colors', 'plain-field-forced-colors']) {
      expect(OWN_RULE_IDS).toContain(id);
      const found = (OWN_RULES_SPEC.rules ?? []).find((item) => item.id === id);
      expect(found?.reviewOnFail, id).toBe(true);
      expect(wcagCriteria(found?.tags ?? []), id).toEqual([]);
    }
  });
});
