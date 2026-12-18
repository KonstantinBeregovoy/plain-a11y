import { describeRule } from '../dictionary/dictionary';
import type { ComparedGroup } from './compare';
import { ROLE_LABELS, SEVERITY_LABELS, toSeverity } from './groupReport';
import { selectorText } from './toCsv';
import { formatPageUrl } from './toMarkdown';
import type { ViolationItem } from './violations';

/** At most this many selectors are listed in a ticket; the rest are counted. */
export const TICKET_SELECTOR_LIMIT = 10;

/** Inline code that a backtick inside the text cannot end early. */
export function codeSpan(text: string): string {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longestRun + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

function foundAs(item: ViolationItem, list: ComparedGroup): string {
  if (list === 'review') return 'Needs manual review';
  if (list === 'aaa') return 'AAA recommendation (optional)';
  return `${SEVERITY_LABELS[toSeverity(item.impact)]} issue`;
}

function wcagText(wcag: readonly string[]): string {
  return wcag.length === 0 ? 'no success criterion (best practice)' : wcag.join(', ');
}

/**
 * One finding as a Markdown ticket: what is wrong, who is affected, how to fix,
 * the role, the severity, the WCAG criteria with the link to the rule, and the elements.
 * The page address keeps only scheme, host and path.
 */
export function toTicket(item: ViolationItem, list: ComparedGroup, url: string): string {
  const rule = describeRule(item.id, item.help);
  const lines = [
    `# ${rule.title}`,
    '',
    `- Page: ${formatPageUrl(url)}`,
    `- Found as: ${foundAs(item, list)}`,
    `- Role: ${ROLE_LABELS[rule.role]}`,
  ];
  if (item.wcag !== undefined) lines.push(`- WCAG: ${wcagText(item.wcag)}`);
  lines.push(`- Rule: ${codeSpan(item.id)}${item.helpUrl ? `, ${item.helpUrl}` : ''}`, '');

  lines.push('## What is wrong', '', `${rule.title}.`, '');
  if (rule.whoIsAffected) lines.push('## Who is affected', '', rule.whoIsAffected, '');
  if (rule.howToFix) {
    const heading = list === 'review' ? 'If confirmed, how to fix' : 'How to fix';
    lines.push(`## ${heading}`, '', rule.howToFix, '');
  }

  lines.push(`## Elements: ${item.nodeCount}`, '');
  const shown = item.targets.slice(0, TICKET_SELECTOR_LIMIT);
  for (const target of shown) lines.push(`- ${codeSpan(selectorText(target))}`);
  const rest = item.targets.length - shown.length;
  if (rest > 0) lines.push(`- … and ${rest} more.`);
  if (shown.length === 0) {
    lines.push('No selectors: the elements cannot be reached from the page, for example inside an embedded frame.');
  }
  lines.push('');

  lines.push(
    'Found by the automated check of Plain A11y. It covers only part of the accessibility requirements.',
  );
  return `${lines.join('\n')}\n`;
}
