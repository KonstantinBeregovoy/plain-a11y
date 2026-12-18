import { formatDate } from './toMarkdown';

/**
 * `plain-a11y-<host>-<YYYY-MM-DD>.<extension>`, with the local date of the check.
 * Characters of the host other than letters, digits, `.` and `-` become `-`
 * (a port such as `:8080` is not allowed in file names on Windows).
 */
export function exportFileName(url: string, checkedAt: Date, extension: 'csv' | 'json'): string {
  let host = '';
  try {
    host = new URL(url).host;
  } catch {
    // Not an address: the file is named after the page in general.
  }
  const safeHost = host.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '');
  return `plain-a11y-${safeHost || 'page'}-${formatDate(checkedAt)}.${extension}`;
}
