import { describe, expect, it } from 'vitest';
import { AAA_BLOCK_RULE_IDS } from '../src/content/axeOptions';
import { UNCLEAR_AAA_RULES, buildCheckResult, toViolationItems, wcagCriteria } from '../src/report/violations';

describe('toViolationItems', () => {
  it('converts axe violations into list rows', () => {
    const items = toViolationItems([
      { id: 'image-alt', help: 'Images must have alternate text', impact: 'critical', nodes: [{ target: ['#a'] }, { target: ['.b > img'] }] },
      { id: 'color-contrast', help: 'Elements must have sufficient color contrast', impact: 'serious', nodes: [{ target: ['p'] }] },
    ]);
    expect(items).toEqual([
      { id: 'image-alt', help: 'Images must have alternate text', impact: 'critical', nodeCount: 2, targets: ['#a', '.b > img'] },
      { id: 'color-contrast', help: 'Elements must have sufficient color contrast', impact: 'serious', nodeCount: 1, targets: ['p'] },
    ]);
  });

  it('uses unknown when impact is missing', () => {
    expect(
      toViolationItems([{ id: 'x', help: 'X', impact: null, nodes: [] }, { id: 'y', help: 'Y', nodes: [{ target: ['p'] }] }]),
    ).toEqual([
      { id: 'x', help: 'X', impact: 'unknown', nodeCount: 0, targets: [] },
      { id: 'y', help: 'Y', impact: 'unknown', nodeCount: 1, targets: ['p'] },
    ]);
  });

  it('returns an empty list for an empty result', () => {
    expect(toViolationItems([])).toEqual([]);
  });

  it('keeps simple selectors and shadow DOM paths, and skips iframe targets', () => {
    const [item] = toViolationItems([
      {
        id: 'image-alt',
        help: 'h',
        impact: 'critical',
        nodes: [
          { target: ['img'] },
          { target: [['#host', 'img']] },
          { target: [['#outer', '#inner', 'button']] },
          { target: ['iframe', 'img'] },
          { target: ['iframe', ['#host', 'img']] },
        ],
      },
    ]);
    expect(item?.nodeCount).toBe(5);
    expect(item?.targets).toEqual([
      'img',
      ['#host', 'img'],
      ['#outer', '#inner', 'button'],
    ]);
  });

  it('skips malformed targets', () => {
    const [item] = toViolationItems([
      {
        id: 'image-alt',
        help: 'h',
        impact: 'critical',
        nodes: [
          { target: [] },
          { target: [[]] },
          { target: [[1, 2]] },
          { target: [{ fromShadowDom: ['#a'] }] },
        ],
      },
    ]);
    expect(item?.targets).toEqual([]);
  });
});

describe('buildCheckResult', () => {
  const rule = (id: string, impact: 'critical' | 'minor' | null = 'critical') => ({
    id,
    help: `help ${id}`,
    impact,
    nodes: [{ target: ['p'] }],
  });
  const AAA = ['color-contrast-enhanced', 'meta-refresh-no-exceptions'];

  it('puts violations in items, incomplete cases in review and AAA violations in aaa', () => {
    const result = buildCheckResult(
      {
        violations: [rule('image-alt'), rule('color-contrast-enhanced', 'minor')],
        incomplete: [rule('video-caption', null)],
      },
      AAA,
    );
    expect(result.items.map((item) => item.id)).toEqual(['image-alt']);
    expect(result.review.map((item) => item.id)).toEqual(['video-caption']);
    expect(result.aaa.map((item) => item.id)).toEqual(['color-contrast-enhanced']);
  });

  it('drops unclear AAA cases instead of flooding the manual-review list', () => {
    const result = buildCheckResult(
      {
        violations: [],
        incomplete: [rule('color-contrast-enhanced', null), rule('video-caption', null)],
      },
      AAA,
    );
    expect(result.review.map((item) => item.id)).toEqual(['video-caption']);
    expect(result.aaa).toEqual([]);
  });

  it('shows links with the same text and different addresses in the AAA block, with every link of each group (TASK-48)', () => {
    const group = (first: string, others: string[]) => ({
      target: [first],
      any: [],
      none: [],
      all: [{ relatedNodes: others.map((target) => ({ target: [target] })) }],
    });
    const result = buildCheckResult(
      {
        violations: [],
        incomplete: [
          { ...rule('identical-links-same-purpose', 'minor'), nodes: [group('#a', ['#b', '#c']), group('#x', ['#y'])] },
          rule('color-contrast-enhanced', null),
          rule('meta-refresh-no-exceptions', null),
        ],
      },
      AAA_BLOCK_RULE_IDS,
    );
    expect(result.items).toEqual([]);
    expect(result.review).toEqual([]);
    expect(result.aaa).toHaveLength(1);
    expect(result.aaa[0]).toMatchObject({
      id: 'identical-links-same-purpose',
      nodeCount: 5,
      targets: ['#a', '#b', '#c', '#x', '#y'],
    });
  });

  it('takes unclear results only of rules that belong to the AAA block', () => {
    for (const id of UNCLEAR_AAA_RULES) expect(AAA_BLOCK_RULE_IDS, id).toContain(id);
  });

  it('sends a violation of a review-only rule to the manual review, not to the issues', () => {
    const result = buildCheckResult(
      {
        violations: [rule('image-alt'), rule('label-content-name-mismatch')],
        incomplete: [],
      },
      AAA,
    );
    expect(result.items.map((item) => item.id)).toEqual(['image-alt']);
    expect(result.review.map((item) => item.id)).toEqual(['label-content-name-mismatch']);
    expect(result.review[0]?.impact).toBe('unknown');
    expect(result.review[0]?.nodeCount).toBe(1);
  });

  it('keeps one item per rule when the rule is in both lists, with the elements added up', () => {
    const twoNodes = {
      ...rule('label-content-name-mismatch'),
      nodes: [{ target: ['a'] }, { target: ['b'] }],
    };
    const result = buildCheckResult(
      {
        violations: [twoNodes],
        incomplete: [rule('label-content-name-mismatch', null)],
      },
      AAA,
    );
    expect(result.review).toHaveLength(1);
    expect(result.review[0]?.nodeCount).toBe(3);
    expect(result.review[0]?.targets).toEqual(['p', 'a', 'b']);
  });

  it('sends failures of the own motion rules to the AAA block, not to the issues or the review (TASK-41)', () => {
    const result = buildCheckResult(
      {
        violations: [rule('plain-motion-reduced'), rule('plain-motion-styles-unreadable')],
        incomplete: [],
      },
      AAA_BLOCK_RULE_IDS,
    );
    expect(result.items).toEqual([]);
    expect(result.review).toEqual([]);
    expect(result.aaa.map((item) => item.id)).toEqual(['plain-motion-reduced', 'plain-motion-styles-unreadable']);
  });

  it('returns three empty lists for an empty result', () => {
    expect(buildCheckResult({ violations: [], incomplete: [] }, AAA)).toEqual({
      items: [],
      review: [],
      aaa: [],
    });
  });

  it('keeps the compact item format', () => {
    const [aaa] = buildCheckResult(
      { violations: [rule('meta-refresh-no-exceptions', 'minor')], incomplete: [] },
      AAA,
    ).aaa;
    expect(aaa).toEqual({
      id: 'meta-refresh-no-exceptions',
      help: 'help meta-refresh-no-exceptions',
      impact: 'minor',
      nodeCount: 1,
      targets: ['p'],
    });
  });
});

describe('the WCAG criteria and the help link of a rule (TASK-43)', () => {
  it('reads success criteria from axe tags and skips level and other tags', () => {
    expect(
      wcagCriteria(['cat.color', 'wcag2aa', 'wcag143', 'wcag21aa', 'wcag1411', 'TTv5', 'EN-301-549', 'EN-9.1.4.3', 'ACT']),
    ).toEqual(['1.4.3', '1.4.11']);
    expect(wcagCriteria(['wcag2aaa', 'wcag146'])).toEqual(['1.4.6']);
    expect(wcagCriteria(['best-practice', 'cat.semantics'])).toEqual([]);
    expect(wcagCriteria(['wcag111', 'wcag111'])).toEqual(['1.1.1']);
  });

  it('keeps the help link and the criteria when axe gives them', () => {
    const [item] = toViolationItems([
      {
        id: 'image-alt',
        help: 'h',
        impact: 'critical',
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
        tags: ['cat.text-alternatives', 'wcag2a', 'wcag111', 'section508'],
        nodes: [{ target: ['img'] }],
      },
    ]);
    expect(item?.helpUrl).toBe('https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI');
    expect(item?.wcag).toEqual(['1.1.1']);
  });

  it('keeps them in the review list when two copies of a rule are merged', () => {
    const rule = { id: 'label-content-name-mismatch', help: 'h', helpUrl: 'https://example.com/r', tags: ['wcag21a', 'wcag253'] };
    const result = buildCheckResult(
      {
        violations: [{ ...rule, impact: 'serious', nodes: [{ target: ['a'] }] }],
        incomplete: [{ ...rule, impact: null, nodes: [{ target: ['b'] }] }],
      },
      [],
    );
    expect(result.review).toHaveLength(1);
    expect(result.review[0]?.helpUrl).toBe('https://example.com/r');
    expect(result.review[0]?.wcag).toEqual(['2.5.3']);
  });
});
