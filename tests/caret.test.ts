import { describe, expect, it } from 'vitest';
import {
  animatesCaretColor,
  backgroundBehind,
  caretContrastResult,
  contrastRatio,
  isCaretAlwaysHidden,
  isCaretHidden,
  parseAlpha,
  parseRgb,
  readColor,
  type ColorReader,
} from '../src/content/caret';
import { OWN_AAA_RULE_IDS } from '../src/content/axeOptions';
import { OWN_RULE_IDS, OWN_RULES_SPEC } from '../src/content/ownRules';

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const NONE = 'none';

/** Stands in for the canvas: knows a few modern colors, as Chromium 156 draws them. */
const fakeCanvas: ColorReader = (value) => {
  const known: Record<string, [number, number, number]> = {
    'oklch(0.95 0 0)': [238, 238, 238],
    'oklch(0.4 0.2 260)': [0, 54, 177],
    'oklch(0.5 0.1 30 / 0)': [0, 0, 0],
    'lab(100 0 0)': [255, 255, 255],
  };
  const rgb = known[value];
  return rgb === undefined ? null : { r: rgb[0], g: rgb[1], b: rgb[2], a: 1 };
};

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

describe('parseAlpha', () => {
  it('reads the alpha after the slash of any color function', () => {
    expect(parseAlpha('color(srgb 0 0 0 / 0)')).toBe(0);
    expect(parseAlpha('oklch(0.5 0.1 30 / 0)')).toBe(0);
    expect(parseAlpha('lab(50 20 30 / 50%)')).toBe(0.5);
    expect(parseAlpha('oklch(0.9 0 0)')).toBe(1);
  });

  it('gives null for anything that is not one color function', () => {
    expect(parseAlpha('auto')).toBeNull();
    expect(parseAlpha('color-mix(in srgb, oklch(0.5 0 0), transparent)')).toBeNull();
    expect(parseAlpha('oklch(0.5 0 0 / none)')).toBeNull();
  });
});

describe('readColor', () => {
  it('reads rgb() as text and other forms through the reader, with the alpha from the text', () => {
    expect(readColor('rgb(1, 2, 3)', fakeCanvas)).toEqual({ r: 1, g: 2, b: 3, a: 1 });
    expect(readColor('oklch(0.95 0 0)', fakeCanvas)).toEqual({ r: 238, g: 238, b: 238, a: 1 });
    expect(readColor('oklch(0.5 0.1 30 / 0)', fakeCanvas)?.a).toBe(0);
  });

  it('gives null without a reader or for a color the reader does not know', () => {
    expect(readColor('oklch(0.95 0 0)')).toBeNull();
    expect(readColor('oklch(0.1 0 0)', fakeCanvas)).toBeNull();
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

  it('reads a modern background color through the reader', () => {
    expect(backgroundBehind([{ backgroundColor: 'lab(100 0 0)', backgroundImage: NONE }], fakeCanvas)).toEqual(WHITE);
    expect(backgroundBehind([{ backgroundColor: 'lab(100 0 0)', backgroundImage: NONE }])).toBeNull();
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

  it('finds a transparent caret in any color function, as Chromium computes it', () => {
    // color-mix(in srgb, red, transparent 100%) computes to color(srgb 0 0 0 / 0).
    expect(isCaretHidden('color(srgb 0 0 0 / 0)')).toBe(true);
    expect(isCaretHidden('oklch(0.5 0.1 30 / 0)')).toBe(true);
    expect(isCaretHidden('oklch(0.5 0.1 30 / 0%)')).toBe(true);
    expect(isCaretHidden('oklch(0.5 0.1 30)')).toBe(false);
    expect(isCaretHidden('oklch(0.5 0.1 30 / 0.4)')).toBe(false);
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

  it('measures a modern caret color through the reader', () => {
    expect(caretContrastResult('oklch(0.95 0 0)', 'rgb(0, 0, 0)', WHITE, fakeCanvas)).toBe(false);
    expect(caretContrastResult('oklch(0.4 0.2 260)', 'rgb(0, 0, 0)', WHITE, fakeCanvas)).toBe(true);
    // The same text as the text color is left to the text contrast rule, whatever the form.
    expect(caretContrastResult('oklch(0.95 0 0)', 'oklch(0.95 0 0)', WHITE)).toBe(true);
    // Without a reader a modern color cannot be measured.
    expect(caretContrastResult('oklch(0.95 0 0)', 'rgb(0, 0, 0)', WHITE)).toBeUndefined();
  });

  it('counts the transparency of a caret against its background', () => {
    expect(caretContrastResult('rgba(0, 0, 0, 0.2)', 'rgb(0, 0, 0)', WHITE)).toBe(false);
  });

  it('cannot tell when the background is unknown, and leaves a hidden caret to its own rule', () => {
    expect(caretContrastResult('rgb(221, 221, 221)', 'rgb(0, 0, 0)', null)).toBeUndefined();
    expect(caretContrastResult('rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)', WHITE)).toBe(true);
  });

  it('finds a caret color animated by the page, and nothing else', () => {
    const blink = [{ caretColor: 'rgb(0, 0, 0)' }, { caretColor: 'rgba(0, 0, 0, 0)' }, { caretColor: 'rgb(0, 0, 0)' }];
    const glow = [{ boxShadow: 'none' }, { boxShadow: '0 0 4px red' }];
    const same = [{ caretColor: 'rgb(0, 0, 0)' }, { caretColor: 'rgb(0, 0, 0)' }];
    expect(animatesCaretColor([blink])).toBe(true);
    expect(animatesCaretColor([glow, blink])).toBe(true);
    // caret-animation: manual with no animation: no running animations at all.
    expect(animatesCaretColor([])).toBe(false);
    expect(animatesCaretColor([glow])).toBe(false);
    expect(animatesCaretColor([same])).toBe(false);
  });
});

describe('hidden caret and animation (TASK-36)', () => {
  // @keyframes blink { 50% { caret-color: transparent } }: the keyframes as Chromium and Firefox give them.
  const chromiumBlink = [{ caretColor: 'rgb(0, 0, 0)' }, { caretColor: 'rgba(0, 0, 0, 0)' }, { caretColor: 'rgb(0, 0, 0)' }];
  const firefoxBlink = [{ caretColor: 'auto' }, { caretColor: 'transparent' }, { caretColor: 'auto' }];
  const glow = [{ boxShadow: 'none' }, { boxShadow: '0 0 4px red' }];
  const allHidden = [{ caretColor: 'rgba(0, 0, 0, 0)' }, { caretColor: 'rgba(0, 0, 0, 0)' }];

  it('does not take the transparent frame of a caret color animation for a hidden caret', () => {
    expect(isCaretAlwaysHidden('rgba(0, 0, 0, 0)', [chromiumBlink])).toBe(false);
    expect(isCaretAlwaysHidden('rgba(0, 0, 0, 0)', [firefoxBlink])).toBe(false);
    expect(isCaretAlwaysHidden('rgba(0, 0, 0, 0)', [glow, chromiumBlink])).toBe(false);
    expect(isCaretAlwaysHidden('rgb(0, 0, 0)', [chromiumBlink])).toBe(false);
  });

  it('still finds a caret that stays transparent', () => {
    expect(isCaretAlwaysHidden('rgba(0, 0, 0, 0)', [])).toBe(true);
    expect(isCaretAlwaysHidden('color(srgb 0 0 0 / 0)', [glow])).toBe(true);
    expect(isCaretAlwaysHidden('rgba(0, 0, 0, 0)', [allHidden])).toBe(true);
    expect(isCaretAlwaysHidden('rgb(0, 0, 0)', [])).toBe(false);
  });
});

describe('own rules for axe', () => {
  it('are review-only or AAA, use only their own checks and have ids that cannot clash with axe', () => {
    const checkIds = new Set((OWN_RULES_SPEC.checks ?? []).map((check) => check.id));
    const rules = OWN_RULES_SPEC.rules ?? [];
    expect(rules.map((rule) => rule.id)).toEqual(OWN_RULE_IDS);
    for (const rule of rules) {
      expect(rule.id, rule.id).toMatch(/^plain-/);
      // An AAA rule must fail to reach the AAA block (TASK-41): its unclear results are dropped.
      const aaa = OWN_AAA_RULE_IDS.includes(rule.id);
      expect(rule.reviewOnFail === true, rule.id).toBe(!aaa);
      expect(rule.tags?.includes('wcag2aaa'), rule.id).toBe(aaa);
      for (const check of [...(rule.all ?? []), ...(rule.any ?? []), ...(rule.none ?? [])]) {
        expect(typeof check === 'string' && checkIds.has(check), `${rule.id}: ${String(check)}`).toBe(true);
      }
      // No success criterion is about forced colors, so those rules link to what the mode does (TASK-49).
      const help = rule.id.endsWith('-forced-colors')
        ? /^https:\/\/developer\.mozilla\.org\/.*forced-colors$/
        : /^https:\/\/www\.w3\.org\/WAI\/WCAG22\/Understanding\//;
      expect(rule.metadata?.helpUrl, rule.id).toMatch(help);
    }
  });
});
