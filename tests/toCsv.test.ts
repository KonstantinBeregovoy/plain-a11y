import { describe, expect, it } from 'vitest';
import { describeRule } from '../src/dictionary/dictionary';
import { compareChecks } from '../src/report/compare';
import { CSV_BOM, CSV_HEADER, csvCell, selectorText, toCsv } from '../src/report/toCsv';
import { toExportData, type ExportInput } from '../src/report/toJson';
import type { ViolationItem } from '../src/report/violations';

function item(id: string, impact: ViolationItem['impact'], extra: Partial<ViolationItem> = {}): ViolationItem {
  return { id, help: `help ${id}`, impact, nodeCount: 1, targets: [], ...extra };
}

function csvOf(overrides: Partial<ExportInput>): string {
  return toCsv(
    toExportData({
      url: 'https://example.com/shop?token=secret',
      // Noon local time, so the local date is the same in every time zone of the test machine.
      checkedAt: new Date(2026, 11, 18, 12, 0),
      items: [],
      review: [],
      aaa: [],
      includeAaa: true,
      ...overrides,
    }),
  );
}

/** A small RFC 4180 reader, enough to check what a spreadsheet would see. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\r' && text[index + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      index += 1;
    } else {
      cell += char;
    }
  }
  return rows;
}

describe('csvCell', () => {
  it('leaves a plain cell as it is', () => {
    expect(csvCell('Image has no text description')).toBe('Image has no text description');
    expect(csvCell('')).toBe('');
  });

  it('quotes a cell with a comma, a quote or a line break, and doubles the quotes', () => {
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"');
    expect(csvCell('one\r\ntwo')).toBe('"one\r\ntwo"');
  });

  it('puts a quote mark in front of a cell a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("https://evil.example","x")')).toBe('"\'=HYPERLINK(""https://evil.example"",""x"")"');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-2+3')).toBe("'-2+3");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('\t=1')).toBe("'\t=1");
    expect(csvCell('a=1')).toBe('a=1');
  });
});

describe('selectorText', () => {
  it('joins a path through shadow roots', () => {
    expect(selectorText('p.note')).toBe('p.note');
    expect(selectorText(['my-card', 'button'])).toBe('my-card >>> button');
  });
});

describe('toCsv', () => {
  it('starts with a BOM and a header row, and ends every row with CRLF', () => {
    const text = csvOf({});
    expect(text.startsWith(CSV_BOM)).toBe(true);
    expect(text).toBe(`${CSV_BOM}${CSV_HEADER.join(',')}\r\n`);
  });

  it('writes one row per rule with the texts, the WCAG criteria, the link, the selectors, the page and the date', () => {
    const text = csvOf({
      items: [
        item('image-alt', 'critical', {
          nodeCount: 3,
          targets: ['img.hero', ['my-card', 'img']],
          helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
          wcag: ['1.1.1'],
        }),
      ],
    });
    const [header, row] = parseCsv(text.slice(CSV_BOM.length));
    expect(header).toEqual([...CSV_HEADER]);
    const rule = describeRule('image-alt', '');
    expect(row).toEqual([
      'Issue',
      'Critical',
      'Content',
      rule.title,
      'image-alt',
      '3',
      '',
      '',
      rule.whoIsAffected,
      rule.howToFix,
      '1.1.1',
      'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
      'img.hero\nmy-card >>> img',
      'https://example.com/shop',
      '2026-12-18',
    ]);
    expect(text).not.toContain('secret');
  });

  it('writes the manual review and AAA rows without a severity, and AAA only when shown', () => {
    const lists = {
      review: [item('video-caption', 'unknown')],
      aaa: [item('color-contrast-enhanced', 'serious')],
    };
    const shown = parseCsv(csvOf(lists).slice(1));
    expect(shown.slice(1).map((row) => [row[0], row[1], row[4]])).toEqual([
      ['Needs manual review', '', 'video-caption'],
      ['AAA recommendation', '', 'color-contrast-enhanced'],
    ]);
    const hidden = parseCsv(csvOf({ ...lists, includeAaa: false }).slice(1));
    expect(hidden.slice(1).map((row) => row[4])).toEqual(['video-caption']);
  });

  it('guards selectors taken from the page against formula injection', () => {
    const text = csvOf({ items: [item('label', 'critical', { targets: ['=cmd|"/c calc"!A1', '-x'] })] });
    const row = parseCsv(text.slice(1))[1];
    expect(row?.[12]).toBe('\'=cmd|"/c calc"!A1\n-x');
  });

  it('adds the change, the old number of elements, and a row for each fixed rule', () => {
    const previous = {
      checkedAt: Date.UTC(2026, 11, 18, 9, 0),
      items: [item('image-alt', 'critical', { nodeCount: 5 }), item('link-name', 'serious', { nodeCount: 2 })],
      review: [],
      aaa: [],
    };
    const current = { items: [item('image-alt', 'critical', { nodeCount: 2 }), item('label', 'critical')], review: [], aaa: [] };
    const rows = parseCsv(csvOf({ ...current, comparison: compareChecks(previous, current) }).slice(1)).slice(1);
    expect(rows.map((row) => [row[0], row[1], row[4], row[5], row[6], row[7]])).toEqual([
      ['Issue', 'Critical', 'image-alt', '2', 'still there', '5'],
      ['Issue', 'Critical', 'label', '1', 'new', ''],
      ['Issue', 'Serious', 'link-name', '0', 'fixed', '2'],
    ]);
  });
});
