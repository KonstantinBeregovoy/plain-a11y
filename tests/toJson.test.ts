import { describe, expect, it } from 'vitest';
import { describeRule } from '../src/dictionary/dictionary';
import { compareChecks } from '../src/report/compare';
import { EXPORT_NOTE, EXPORT_VERSION, toExportData, toJson, type ExportInput } from '../src/report/toJson';
import type { ViolationItem } from '../src/report/violations';

function item(id: string, impact: ViolationItem['impact'], extra: Partial<ViolationItem> = {}): ViolationItem {
  return { id, help: `help ${id}`, impact, nodeCount: 1, targets: [], ...extra };
}

const CHECKED_AT = new Date(Date.UTC(2026, 11, 18, 10, 5));

function input(overrides: Partial<ExportInput> = {}): ExportInput {
  return {
    url: 'https://example.com/shop/cart?session=secret#top',
    checkedAt: CHECKED_AT,
    items: [],
    review: [],
    aaa: [],
    includeAaa: true,
    ...overrides,
  };
}

describe('toExportData', () => {
  it('has a version, the page without query and fragment, the time in UTC and the note', () => {
    const data = toExportData(input());
    expect(data).toMatchObject({
      version: EXPORT_VERSION,
      tool: 'Plain A11y',
      page: 'https://example.com/shop/cart',
      checkedAt: '2026-12-18T10:05:00.000Z',
      note: EXPORT_NOTE,
      aaaIncluded: true,
      issues: [],
      review: [],
      aaa: [],
      comparison: null,
    });
    expect(EXPORT_VERSION).toBe(1);
    expect(JSON.stringify(data)).not.toContain('secret');
  });

  it('describes a finding with the dictionary texts, the WCAG criteria, the link and the selectors', () => {
    const data = toExportData(
      input({
        items: [
          item('image-alt', 'critical', {
            nodeCount: 3,
            targets: ['img.hero', ['my-card', 'img']],
            helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
            wcag: ['1.1.1'],
          }),
        ],
      }),
    );
    const rule = describeRule('image-alt', '');
    expect(data.issues).toEqual([
      {
        rule: 'image-alt',
        title: rule.title,
        severity: 'critical',
        role: 'content',
        whoIsAffected: rule.whoIsAffected,
        howToFix: rule.howToFix,
        wcag: ['1.1.1'],
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
        elements: 3,
        selectors: ['img.hero', ['my-card', 'img']],
        change: null,
        elementsBefore: null,
      },
    ]);
  });

  it('uses null for what is not known: a rule outside the dictionary, a result kept by an older version', () => {
    const [finding] = toExportData(input({ items: [item('brand-new-rule', 'moderate')] })).issues;
    expect(finding).toMatchObject({
      title: 'help brand-new-rule',
      severity: 'minor',
      role: 'code',
      whoIsAffected: null,
      howToFix: null,
      wcag: null,
      helpUrl: null,
    });
  });

  it('orders issues as the popup does: by severity, then by role', () => {
    const data = toExportData(
      input({
        items: [
          item('tabindex', 'minor'),
          item('label', 'critical'),
          item('color-contrast', 'serious'),
          item('image-alt', 'critical'),
        ],
      }),
    );
    expect(data.issues.map((finding) => finding.rule)).toEqual(['image-alt', 'label', 'color-contrast', 'tabindex']);
  });

  it('gives no severity in the manual review and the AAA list', () => {
    const data = toExportData(
      input({ review: [item('video-caption', 'unknown')], aaa: [item('color-contrast-enhanced', 'serious')] }),
    );
    expect(data.review[0]?.severity).toBeNull();
    expect(data.aaa[0]?.severity).toBeNull();
    expect(data.aaa[0]?.rule).toBe('color-contrast-enhanced');
  });

  it('leaves AAA recommendations out when the AAA block is hidden, and says so', () => {
    const data = toExportData(input({ aaa: [item('color-contrast-enhanced', 'serious')], includeAaa: false }));
    expect(data.aaa).toEqual([]);
    expect(data.aaaIncluded).toBe(false);
  });

  describe('with a previous check of the same page', () => {
    const previous = {
      checkedAt: Date.UTC(2026, 11, 18, 9, 0),
      items: [item('image-alt', 'critical', { nodeCount: 5 }), item('link-name', 'serious')],
      review: [item('video-caption', 'unknown')],
      aaa: [item('color-contrast-enhanced', 'minor')],
    };
    const current = {
      items: [item('image-alt', 'critical', { nodeCount: 2 }), item('label', 'critical')],
      review: [],
      aaa: [],
    };
    const comparison = compareChecks(previous, current);

    it('marks new and still-there findings with the old number of elements', () => {
      const data = toExportData(input({ ...current, comparison }));
      expect(data.issues.map(({ rule, change, elementsBefore }) => ({ rule, change, elementsBefore }))).toEqual([
        { rule: 'image-alt', change: 'still there', elementsBefore: 5 },
        { rule: 'label', change: 'new', elementsBefore: null },
      ]);
    });

    it('gives the numbers of the popup line and the fixed rules of all lists', () => {
      const data = toExportData(input({ ...current, comparison }));
      expect(data.comparison).toEqual({
        previousCheckedAt: '2026-12-18T09:00:00.000Z',
        issues: { fixed: 1, new: 1, stillThere: 1 },
        fixed: [
          {
            list: 'issues',
            rule: 'link-name',
            title: describeRule('link-name', '').title,
            severity: 'serious',
            role: 'content',
            elementsBefore: 1,
          },
          {
            list: 'review',
            rule: 'video-caption',
            title: describeRule('video-caption', '').title,
            severity: null,
            role: describeRule('video-caption', '').role,
            elementsBefore: 1,
          },
          {
            list: 'aaa',
            rule: 'color-contrast-enhanced',
            title: describeRule('color-contrast-enhanced', '').title,
            severity: null,
            role: describeRule('color-contrast-enhanced', '').role,
            elementsBefore: 1,
          },
        ],
      });
    });

    it('lists fixed AAA recommendations only when the AAA block is shown', () => {
      const data = toExportData(input({ ...current, comparison, includeAaa: false }));
      expect(data.comparison?.fixed.map((fixed) => fixed.list)).toEqual(['issues', 'review']);
    });
  });
});

describe('toJson', () => {
  it('writes the shape as indented JSON that reads back the same', () => {
    const data = toExportData(input({ items: [item('image-alt', 'critical', { targets: ['img'] })] }));
    const text = toJson(data);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('\n  "version": 1,');
    expect(JSON.parse(text)).toEqual(data);
  });
});
