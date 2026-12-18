import { ROLE_LABELS, SEVERITY_LABELS } from './groupReport';
import { formatDate } from './toMarkdown';
import type { ExportData, ExportFinding } from './toJson';
import type { HighlightTarget } from './violations';

/** The byte order mark: without it Excel reads a UTF-8 file in the local code page. */
export const CSV_BOM = '﻿';

export const CSV_HEADER = [
  'List',
  'Severity',
  'Role',
  'Title',
  'Rule',
  'Elements',
  'Change',
  'Elements before',
  'Who is affected',
  'How to fix',
  'WCAG',
  'Help URL',
  'Selectors',
  'Page',
  'Date',
] as const;

const LIST_LABELS = {
  issues: 'Issue',
  review: 'Needs manual review',
  aaa: 'AAA recommendation',
} as const;

/**
 * A spreadsheet runs a cell that starts with one of these as a formula. Page content can end
 * up in selectors, so such a cell gets a `'` in front and is shown as text.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

/** One cell by RFC 4180: in double quotes when it has a comma, a quote or a line break. */
export function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** A path through shadow roots is written as its selectors joined by ` >>> `. */
export function selectorText(target: HighlightTarget): string {
  return typeof target === 'string' ? target : target.join(' >>> ');
}

/**
 * The CSV file: a header row, then one row per rule (issues, manual review, AAA when included,
 * then the rules fixed since the previous check). Rows end with CRLF; the text starts with a BOM.
 */
export function toCsv(data: ExportData): string {
  // The local date of the check, as in the Markdown report.
  const date = formatDate(new Date(data.checkedAt));
  const row = (finding: ExportFinding, list: keyof typeof LIST_LABELS) => [
    LIST_LABELS[list],
    finding.severity === null ? '' : SEVERITY_LABELS[finding.severity],
    ROLE_LABELS[finding.role],
    finding.title,
    finding.rule,
    String(finding.elements),
    finding.change ?? '',
    finding.elementsBefore === null ? '' : String(finding.elementsBefore),
    finding.whoIsAffected ?? '',
    finding.howToFix ?? '',
    (finding.wcag ?? []).join('; '),
    finding.helpUrl ?? '',
    finding.selectors.map(selectorText).join('\n'),
    data.page,
    date,
  ];
  const rows: string[][] = [
    [...CSV_HEADER],
    ...data.issues.map((finding) => row(finding, 'issues')),
    ...data.review.map((finding) => row(finding, 'review')),
    ...data.aaa.map((finding) => row(finding, 'aaa')),
    ...(data.comparison?.fixed ?? []).map((fixed) => [
      LIST_LABELS[fixed.list],
      fixed.severity === null ? '' : SEVERITY_LABELS[fixed.severity],
      ROLE_LABELS[fixed.role],
      fixed.title,
      fixed.rule,
      '0',
      'fixed',
      String(fixed.elementsBefore),
      '',
      '',
      '',
      '',
      '',
      data.page,
      date,
    ]),
  ];
  return `${CSV_BOM}${rows.map((cells) => cells.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
