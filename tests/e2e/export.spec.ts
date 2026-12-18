import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AxeResults } from 'axe-core';
import type { Page } from '@playwright/test';
import { expect, test, type Tools } from './harness';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

type AxeWindow = { axe: { run(): Promise<AxeResults> } };

/** basic.html with a query that must not reach any file, checked, and the popup showing the kept result. */
async function shown(tools: Tools): Promise<{ page: Page; popup: Page }> {
  const page = await tools.open('basic.html?token=secret');
  const popup = await tools.popup();
  await tools.check(page, popup);
  await page.bringToFront();
  await popup.reload();
  await expect(popup.getByText('Issues found: 6 (5 kinds).')).toBeVisible();
  return { page, popup };
}

async function saveFrom(popup: Page, name: 'Save as CSV' | 'Save as JSON') {
  const [download] = await Promise.all([
    popup.waitForEvent('download'),
    popup.getByRole('button', { name }).click(),
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), bytes: readFileSync(path) };
}

function hostPart(baseUrl: string): string {
  return new URL(baseUrl).host.replace(':', '-');
}

test.describe('saving the result as a file (TASK-43)', () => {
  test('“Save as CSV” saves a CSV file with a BOM, a header and one row per rule', async ({ tools }) => {
    const { popup } = await shown(tools);
    const { name, bytes } = await saveFrom(popup, 'Save as CSV');
    expect(name).toMatch(new RegExp(`^plain-a11y-${hostPart(tools.baseUrl).replaceAll('.', '\\.')}-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = bytes.toString('utf8').slice(1);
    const rows = text.split('\r\n');
    expect(rows[0]).toBe('List,Severity,Role,Title,Rule,Elements,Change,Elements before,Who is affected,How to fix,WCAG,Help URL,Selectors,Page,Date');
    expect(rows.at(-1)).toBe('');
    expect(text).toContain(',image-alt,');
    expect(text).toContain('1.1.1');
    expect(text).toMatch(/https:\/\/dequeuniversity\.com\/rules\/axe\/[\d.]+\/image-alt/);
    expect(text).toContain(`${tools.baseUrl}/basic.html`);
    expect(text).not.toContain('secret');
    await expect(popup.getByRole('status')).toContainText(`CSV file passed to the browser to save: ${name}.`);
  });

  test('“Save as JSON” saves the documented shape with the version', async ({ tools }) => {
    const { popup } = await shown(tools);
    const { name, bytes } = await saveFrom(popup, 'Save as JSON');
    expect(name).toMatch(/^plain-a11y-.+-\d{4}-\d{2}-\d{2}\.json$/);
    const data = JSON.parse(bytes.toString('utf8')) as {
      version: number;
      page: string;
      issues: { rule: string; wcag: string[] | null; helpUrl: string | null; selectors: unknown[] }[];
      comparison: unknown;
    };
    expect(data.version).toBe(1);
    expect(data.page).toBe(`${tools.baseUrl}/basic.html`);
    expect(data.issues.map((issue) => issue.rule).sort()).toEqual(
      ['color-contrast', 'image-alt', 'label', 'link-name', 'target-size'],
    );
    const imageAlt = data.issues.find((issue) => issue.rule === 'image-alt');
    expect(imageAlt?.wcag).toContain('1.1.1');
    expect(imageAlt?.helpUrl).toMatch(/^https:\/\/dequeuniversity\.com\//);
    expect(imageAlt?.selectors.length).toBeGreaterThan(0);
    expect(data.comparison).toBeNull();
    expect(bytes.toString('utf8')).not.toContain('secret');
  });

  test('puts the comparison into the file after a fix and a second check', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.evaluate(() => {
      for (const image of document.querySelectorAll('img')) image.alt = 'A described picture';
    });
    await tools.check(page, popup);
    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByText(/issues: 1 fixed, 0 new, 4 still there\./)).toBeVisible();
    const { bytes } = await saveFrom(popup, 'Save as CSV');
    expect(bytes.toString('utf8')).toMatch(/\r\nIssue,Critical,Content,[^\r\n]*,image-alt,0,fixed,\d+,/);
  });
});

test.describe('copying one finding as a ticket (TASK-44)', () => {
  test('copies the ticket of one finding to the clipboard, with the page address without the query', async ({ tools }) => {
    const { popup } = await shown(tools);
    const button = popup.getByRole('button', { name: /^Copy as ticket: Image has no text description/ });
    // From the keyboard: focus the button and press Enter.
    await button.focus();
    await popup.keyboard.press('Enter');
    await expect(popup.getByRole('status')).toContainText('Ticket copied to the clipboard.');
    // The extension page may not read the clipboard, so a page of the local server reads it.
    const reader = await tools.open('clean.html');
    await reader.context().grantPermissions(['clipboard-read'], { origin: tools.baseUrl });
    await reader.bringToFront();
    const copied = await reader.evaluate(() => navigator.clipboard.readText());
    expect(copied.startsWith('# Image has no text description\n')).toBe(true);
    expect(copied).toContain(`- Page: ${tools.baseUrl}/basic.html\n`);
    expect(copied).toContain('- Found as: Critical issue\n');
    expect(copied).toContain('- WCAG: 1.1.1\n');
    expect(copied).toMatch(/- Rule: `image-alt`, https:\/\/dequeuniversity\.com\//);
    expect(copied).not.toContain('secret');
    expect(copied).not.toContain('Form field has no label');
  });

  test('every finding has the button: at least 24 by 24 pixels, reached with Tab, with a visible focus outline', async ({ tools }) => {
    const { popup } = await shown(tools);
    const buttons = popup.getByRole('button', { name: /^Copy as ticket: / });
    expect(await buttons.count()).toBe(await popup.locator('.violations li').count());
    for (const box of await buttons.evaluateAll((list) => list.map((element) => element.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
    // Tab from “Show on page” of the first finding lands on its ticket button.
    await popup.getByRole('button', { name: /^Show on page: / }).first().focus();
    await popup.keyboard.press('Tab');
    const focused = await popup.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      return { text: element.textContent, outline: style.outlineStyle, width: parseFloat(style.outlineWidth) };
    });
    expect(focused).toEqual({ text: 'Copy as ticket', outline: 'solid', width: 3 });
  });
});

test.describe('the popup with a result and the new buttons', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`has no axe violations in the ${scheme} scheme`, async ({ tools }) => {
      const { popup } = await shown(tools);
      await popup.emulateMedia({ colorScheme: scheme });
      await expect(popup.getByRole('button', { name: 'Save as JSON' })).toBeVisible();
      await popup.evaluate(axeSource);
      const results = await popup.evaluate(
        async () => (await (window as unknown as AxeWindow).axe.run()) as AxeResults,
      );
      expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`)).toEqual([]);
    });
  }
});
