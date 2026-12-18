import { describe, expect, it } from 'vitest';
import { describeRule } from '../src/dictionary/dictionary';
import { codeSpan, TICKET_SELECTOR_LIMIT, toTicket } from '../src/report/toTicket';
import type { ViolationItem } from '../src/report/violations';

function item(id: string, impact: ViolationItem['impact'], extra: Partial<ViolationItem> = {}): ViolationItem {
  return { id, help: `help ${id}`, impact, nodeCount: 1, targets: [], ...extra };
}

const URL_WITH_TOKEN = 'https://example.com/shop/cart?token=secret#top';

describe('codeSpan', () => {
  it('wraps text in backticks, more of them when the text has backticks', () => {
    expect(codeSpan('img.hero')).toBe('`img.hero`');
    expect(codeSpan('a[title="x`y"]')).toBe('``a[title="x`y"]``');
    expect(codeSpan('a``b')).toBe('```a``b```');
    expect(codeSpan('`x')).toBe('`` `x ``');
  });
});

describe('toTicket', () => {
  it('builds the whole ticket for an issue', () => {
    const rule = describeRule('image-alt', '');
    const ticket = toTicket(
      item('image-alt', 'critical', {
        nodeCount: 2,
        targets: ['img.hero', ['my-card', 'img']],
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
        wcag: ['1.1.1'],
      }),
      'issues',
      URL_WITH_TOKEN,
    );
    expect(ticket).toBe(
      [
        `# ${rule.title}`,
        '',
        '- Page: https://example.com/shop/cart',
        '- Found as: Critical issue',
        '- Role: Content',
        '- WCAG: 1.1.1',
        '- Rule: `image-alt`, https://dequeuniversity.com/rules/axe/4.14/image-alt?application=axeAPI',
        '',
        '## What is wrong',
        '',
        `${rule.title}.`,
        '',
        '## Who is affected',
        '',
        rule.whoIsAffected,
        '',
        '## How to fix',
        '',
        rule.howToFix,
        '',
        '## Elements: 2',
        '',
        '- `img.hero`',
        '- `my-card >>> img`',
        '',
        'Found by the automated check of Plain A11y. It covers only part of the accessibility requirements.',
        '',
      ].join('\n'),
    );
    expect(ticket).not.toContain('secret');
  });

  it('names the list for the manual review and AAA, and says “if confirmed” for a review fix', () => {
    const review = toTicket(item('color-contrast', 'unknown'), 'review', URL_WITH_TOKEN);
    expect(review).toContain('- Found as: Needs manual review\n');
    expect(review).toContain('## If confirmed, how to fix\n');
    const aaa = toTicket(item('color-contrast-enhanced', 'serious'), 'aaa', URL_WITH_TOKEN);
    expect(aaa).toContain('- Found as: AAA recommendation (optional)\n');
    expect(aaa).toContain('## How to fix\n');
  });

  it('maps the impact to the severity of the popup', () => {
    expect(toTicket(item('link-name', 'serious'), 'issues', URL_WITH_TOKEN)).toContain('- Found as: Serious issue\n');
    expect(toTicket(item('tabindex', 'moderate'), 'issues', URL_WITH_TOKEN)).toContain('- Found as: Minor issue\n');
  });

  it('says when a rule is a best practice with no WCAG criterion', () => {
    const ticket = toTicket(item('region', 'moderate', { wcag: [] }), 'issues', URL_WITH_TOKEN);
    expect(ticket).toContain('- WCAG: no success criterion (best practice)\n');
    expect(toTicket(item('x', 'minor', { wcag: ['1.4.3', '1.4.11'] }), 'issues', URL_WITH_TOKEN)).toContain(
      '- WCAG: 1.4.3, 1.4.11\n',
    );
  });

  it('leaves out what is not known: no WCAG line, no link, no texts outside the dictionary', () => {
    const ticket = toTicket(item('brand-new-rule', 'minor', { targets: ['a'] }), 'issues', URL_WITH_TOKEN);
    expect(ticket.startsWith('# help brand-new-rule\n')).toBe(true);
    expect(ticket).not.toContain('WCAG');
    expect(ticket).toContain('- Rule: `brand-new-rule`\n');
    expect(ticket).toContain('- Role: Code\n');
    expect(ticket).not.toContain('Who is affected');
    expect(ticket).not.toContain('How to fix');
  });

  it(`lists at most ${TICKET_SELECTOR_LIMIT} selectors and counts the rest`, () => {
    const targets = Array.from({ length: 13 }, (_, index) => `li:nth-child(${index + 1}) > a`);
    const ticket = toTicket(item('link-name', 'serious', { nodeCount: 13, targets }), 'issues', URL_WITH_TOKEN);
    expect(ticket).toContain('## Elements: 13\n');
    expect(ticket).toContain('- `li:nth-child(10) > a`\n- … and 3 more.\n');
    expect(ticket).not.toContain('li:nth-child(11)');
  });

  it('says why there are no selectors', () => {
    const ticket = toTicket(item('frame-title', 'serious', { nodeCount: 1 }), 'issues', URL_WITH_TOKEN);
    expect(ticket).toContain(
      '## Elements: 1\n\nNo selectors: the elements cannot be reached from the page, for example inside an embedded frame.\n',
    );
  });

  it('keeps a selector with a backtick inside its code span', () => {
    const ticket = toTicket(item('label', 'critical', { targets: ['input[name="a`b"]'] }), 'issues', URL_WITH_TOKEN);
    expect(ticket).toContain('- ``input[name="a`b"]``\n');
  });
});
