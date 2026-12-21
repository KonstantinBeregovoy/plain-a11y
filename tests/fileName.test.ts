import { describe, expect, it } from 'vitest';
import { exportFileName } from '../src/report/fileName';

const DATE = new Date(2026, 11, 18, 23, 30);

describe('exportFileName', () => {
  it('names the file after the host and the local date of the check', () => {
    expect(exportFileName('https://www.Example.com/path?token=secret#x', DATE, 'csv')).toBe(
      'plain-a11y-www.example.com-2026-12-18.csv',
    );
    expect(exportFileName('https://example.com/', DATE, 'json')).toBe('plain-a11y-example.com-2026-12-18.json');
  });

  it('replaces characters that are not allowed in file names', () => {
    expect(exportFileName('http://127.0.0.1:8080/a', DATE, 'csv')).toBe('plain-a11y-127.0.0.1-8080-2026-12-18.csv');
    expect(exportFileName('http://[::1]:3000/', DATE, 'csv')).toBe('plain-a11y-1-3000-2026-12-18.csv');
  });

  it('uses “page” when there is no host', () => {
    expect(exportFileName('file:///Users/me/page.html', DATE, 'json')).toBe('plain-a11y-page-2026-12-18.json');
    expect(exportFileName('not an address', DATE, 'csv')).toBe('plain-a11y-page-2026-12-18.csv');
  });
});
