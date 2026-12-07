import { describe, expect, it } from 'vitest';
import {
  compareChecks,
  compareGroup,
  comparisonLine,
  isComparison,
  issueChanges,
  samePage,
} from '../src/report/compare';
import type { ViolationItem } from '../src/report/violations';

const item = (id: string, nodeCount = 1): ViolationItem => ({
  id,
  help: id,
  impact: 'serious',
  nodeCount,
  targets: [`#${id}`],
});

describe('the same page', () => {
  it('ignores only the part after #', () => {
    expect(samePage('https://a.test/p', 'https://a.test/p')).toBe(true);
    expect(samePage('https://a.test/p#one', 'https://a.test/p#two')).toBe(true);
    expect(samePage('https://a.test/p', 'https://a.test/p#top')).toBe(true);
    expect(samePage('https://a.test/p?x=1', 'https://a.test/p?x=2')).toBe(false);
    expect(samePage('https://a.test/p', 'https://a.test/q')).toBe(false);
  });
});

describe('comparing one list', () => {
  it('finds a rule that is gone, a new rule and the old count of a rule in both', () => {
    const result = compareGroup(
      [item('image-alt', 3), item('label', 2)],
      [item('image-alt', 1), item('link-name', 4)],
    );
    expect(result.fixed.map((i) => i.id)).toEqual(['label']);
    expect(result.fixed[0]?.nodeCount).toBe(2);
    expect(result.added).toEqual(['link-name']);
    expect(result.before).toEqual({ 'image-alt': 3 });
  });

  it('treats everything as new after an empty check, and everything as fixed before one', () => {
    expect(compareGroup([], [item('a'), item('b')])).toEqual({ fixed: [], added: ['a', 'b'], before: {} });
    const gone = compareGroup([item('a'), item('b')], []);
    expect(gone.fixed.map((i) => i.id)).toEqual(['a', 'b']);
    expect(gone.added).toEqual([]);
  });

  it('finds no change between two equal checks', () => {
    const list = [item('a', 2), item('b', 5)];
    expect(compareGroup(list, list)).toEqual({ fixed: [], added: [], before: { a: 2, b: 5 } });
  });
});

describe('comparing two checks', () => {
  const previous = {
    checkedAt: 1_700_000_000_000,
    items: [item('image-alt'), item('label')],
    review: [item('color-contrast')],
    aaa: [],
  };
  const current = {
    items: [item('image-alt'), item('link-name')],
    review: [],
    aaa: [item('color-contrast-enhanced')],
  };

  it('compares each list on its own and keeps the time of the previous check', () => {
    const comparison = compareChecks(previous, current);
    expect(comparison.previousCheckedAt).toBe(previous.checkedAt);
    expect(comparison.issues.added).toEqual(['link-name']);
    expect(comparison.review.fixed.map((i) => i.id)).toEqual(['color-contrast']);
    expect(comparison.aaa.added).toEqual(['color-contrast-enhanced']);
    expect(isComparison(comparison)).toBe(true);
  });

  it('counts the issues for the line', () => {
    const comparison = compareChecks(previous, current);
    expect(issueChanges(comparison)).toEqual({ fixed: 1, added: 1, still: 1 });
    expect(comparisonLine(comparison, '14:05')).toBe(
      'Since the check at 14:05, issues: 1 fixed, 1 new, 1 still there.',
    );
  });

  it('rejects a damaged stored comparison', () => {
    expect(isComparison(undefined)).toBe(false);
    expect(isComparison({ previousCheckedAt: 1, issues: {}, review: {}, aaa: {} })).toBe(false);
  });
});
