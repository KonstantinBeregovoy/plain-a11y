import { describe, expect, it } from 'vitest';
import {
  backgroundBehind,
  caretContrastResult,
  contrastRatio,
  isCaretAnimationManual,
  isCaretHidden,
  parseRgb,
} from '../src/content/caret';
import { OWN_RULE_IDS, OWN_RULES_SPEC } from '../src/content/ownRules';

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const NONE = 'none';

describe('parseRgb', () => {
  it('reads the computed forms of a color', () => {
    expect(parseRgb('rgb(0, 0, 0)')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseRgb('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseRgb('rgb(10 20 30 / 50%)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
  });

  it('gives null for anything it does not read', () => {
    expect(parseRgb('auto')).toBeNull();
    expect(parseRgb('color(srgb 1 0 0)')).toBeNull();
  });
});

describe('contrastRatio', () => {
  it('matches the known values', () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, WHITE)).toBeCloseTo(21, 5);
    expect(contrastRatio(WHITE, WHITE)).toBe(1);
    // #767676 on white is the classic 4.54:1.
    expect(contrastRatio({ r: 118, g: 118, b: 118, a: 1 }, WHITE)).toBeCloseTo(4.54, 2);
  });
});

describe('backgroundBehind', () => {
  it('takes the first opaque background from the field outwards', () => {
    expect(
      backgroundBehind([
        { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: NONE },
        { backgroundColor: 'rgb(0, 0, 51)', backgroundImage: NONE },
        { backgroundColor: 'rgb(255, 255, 255)', backgroundImage: NONE },
      ]),
    ).toEqual({ r: 0, g: 0, b: 51, a: 1 });
  });

  it('is white when nothing has a background, and mixes a see-through one', () => {
    expect(backgroundBehind([{ backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: NONE }])).toEqual(WHITE);
    expect(backgroundBehind([{ backgroundColor: 'rgba(0, 0, 0, 0.5)', backgroundImage: NONE }])).toEqual({
      r: 127.5,
      g: 127.5,
      b: 127.5,
      a: 1,
    });
  });

  it('gives up on an image or a gradient', () => {
    expect(
      backgroundBehind([{ backgroundColor: 'rgb(255, 255, 255)', backgroundImage: 'linear-gradient(red, blue)' }]),
    ).toBeNull();
  });
});

describe('caret checks', () => {
  it('finds a transparent caret only', () => {
    expect(isCaretHidden('rgba(0, 0, 0, 0)')).toBe(true);
    expect(isCaretHidden('rgb(0, 0, 0)')).toBe(false);
    expect(isCaretHidden('rgba(0, 0, 0, 0.4)')).toBe(false);
  });

  it('leaves a caret in the text color to the text contrast rule', () => {
    expect(caretContrastResult('rgb(200, 200, 200)', 'rgb(200, 200, 200)', WHITE)).toBe(true);
  });

  it('fails an own caret color below 3:1 and passes one at 3:1 or more', () => {
    expect(caretContrastResult('rgb(221, 221, 221)', 'rgb(0, 0, 0)', WHITE)).toBe(false);
    expect(caretContrastResult('rgb(204, 0, 0)', 'rgb(0, 0, 0)', WHITE)).toBe(true);
    // rgb(148, 148, 148) on white is 3.03:1, rgb(149, 149, 149) is 2.99:1.
    expect(caretContrastResult('rgb(148, 148, 148)', 'rgb(0, 0, 0)', WHITE)).toBe(true);
    expect(caretContrastResult('rgb(149, 149, 149)', 'rgb(0, 0, 0)', WHITE)).toBe(false);
  });

  it('counts the transparency of a caret against its background', () => {
    expect(caretContrastResult('rgba(0, 0, 0, 0.2)', 'rgb(0, 0, 0)', WHITE)).toBe(false);
  });

  it('cannot tell when the background is unknown, and leaves a hidden caret to its own rule', () => {
    expect(caretContrastResult('rgb(221, 221, 221)', 'rgb(0, 0, 0)', null)).toBeUndefined();
    expect(caretContrastResult('rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)', WHITE)).toBe(true);
  });

  it('finds a caret animated by the page', () => {
    expect(isCaretAnimationManual('manual')).toBe(true);
    expect(isCaretAnimationManual('auto')).toBe(false);
    // A browser that does not know the property gives an empty value.
    expect(isCaretAnimationManual('')).toBe(false);
  });
});

describe('own rules for axe', () => {
  it('are review-only, use only their own checks and have ids that cannot clash with axe', () => {
    const checkIds = new Set((OWN_RULES_SPEC.checks ?? []).map((check) => check.id));
    const rules = OWN_RULES_SPEC.rules ?? [];
    expect(rules.map((rule) => rule.id)).toEqual(OWN_RULE_IDS);
    for (const rule of rules) {
      expect(rule.id, rule.id).toMatch(/^plain-/);
      expect(rule.reviewOnFail, rule.id).toBe(true);
      for (const check of [...(rule.all ?? []), ...(rule.any ?? []), ...(rule.none ?? [])]) {
        expect(typeof check === 'string' && checkIds.has(check), `${rule.id}: ${String(check)}`).toBe(true);
      }
      expect(rule.metadata?.helpUrl, rule.id).toMatch(/^https:\/\/www\.w3\.org\/WAI\/WCAG22\/Understanding\//);
    }
  });
});
