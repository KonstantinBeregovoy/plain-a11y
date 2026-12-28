import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { expect, test, type Tools } from './harness';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

type AxeWindow = { axe: { run(): Promise<AxeResults> } };

/** Checks `basic.html`, then opens the popup again with the page in front and opens the checklist. */
async function openChecklist(tools: Tools): Promise<{ page: Page; popup: Page }> {
  const page = await tools.open('basic.html');
  const popup = await tools.popup();
  await tools.check(page, popup);
  await page.bringToFront();
  await popup.reload();
  await expect(popup.getByText('Check by hand: 0 of 10 done')).toBeVisible();
  await popup.getByRole('button', { name: 'Show the checklist' }).click();
  await expect(popup.getByRole('checkbox')).toHaveCount(10);
  return { page, popup };
}

async function checklistKeys(tools: Tools): Promise<string[]> {
  return (await tools.storageKeys()).session.filter((key) => key.startsWith('checklist:'));
}

test.describe('the manual checklist (TASK-45)', () => {
  test('keeps the ticks for the page of the tab when the popup opens again', async ({ tools }) => {
    const { page, popup } = await openChecklist(tools);
    await popup.getByRole('checkbox', { name: 'Everything works with the keyboard alone' }).check();
    await popup.getByRole('checkbox', { name: 'The page works when zoomed in' }).check();
    await expect(popup.getByText('Check by hand: 2 of 10 done')).toBeVisible();
    await expect.poll(async () => checklistKeys(tools)).toHaveLength(1);
    // Nothing goes to storage.local: the ticks are not kept after the browser closes.
    expect((await tools.storageKeys()).local.some((key) => key.includes('checklist'))).toBe(false);

    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByText('Check by hand: 2 of 10 done')).toBeVisible();
    await popup.getByRole('button', { name: 'Show the checklist' }).click();
    await expect(popup.getByRole('checkbox', { name: 'The page works when zoomed in' })).toBeChecked();
    await expect(popup.getByRole('checkbox', { name: 'Nothing traps the keyboard' })).not.toBeChecked();
  });

  test('gives the ticks back after a reload and a new check of the same page', async ({ tools }) => {
    const { page, popup } = await openChecklist(tools);
    await popup.getByRole('checkbox', { name: 'Video has captions and audio has a text version' }).check();
    await expect.poll(async () => checklistKeys(tools)).toHaveLength(1);
    await page.reload();
    await tools.check(page, popup);
    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByText('Check by hand: 1 of 10 done')).toBeVisible();
  });

  test('starts empty in another tab, and is forgotten when the tab is closed', async ({ tools }) => {
    const { page, popup } = await openChecklist(tools);
    await popup.getByRole('checkbox', { name: 'Nothing traps the keyboard' }).check();
    await expect.poll(async () => checklistKeys(tools)).toHaveLength(1);

    const other = await tools.open('basic.html');
    await tools.check(other, popup);
    await other.bringToFront();
    await popup.reload();
    await expect(popup.getByText('Check by hand: 0 of 10 done')).toBeVisible();

    await page.close();
    await expect.poll(async () => checklistKeys(tools)).toHaveLength(0);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`has no axe violations with the list open in the ${scheme} scheme`, async ({ tools }) => {
      const { popup } = await openChecklist(tools);
      await popup.getByRole('checkbox', { name: 'Everything works with the keyboard alone' }).check();
      await popup.emulateMedia({ colorScheme: scheme });
      await popup.evaluate(axeSource);
      const results = await popup.evaluate(
        async () => (await (window as unknown as AxeWindow).axe.run()) as AxeResults,
      );
      expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`)).toEqual([]);
    });
  }

  test('is used with the keyboard: the toggle keeps focus and Space ticks a box', async ({ tools }) => {
    const { popup } = await openChecklist(tools);
    const toggle = popup.getByRole('button', { name: 'Hide the checklist' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.focus();
    await popup.keyboard.press('Tab');
    await popup.keyboard.press('Space');
    await expect(popup.getByRole('checkbox', { name: 'Everything works with the keyboard alone' })).toBeChecked();
    const outline = await popup.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
    expect(outline).toBe('solid');

    await toggle.focus();
    await popup.keyboard.press('Enter');
    await expect(popup.getByRole('button', { name: 'Show the checklist' })).toBeFocused();
    await expect(popup.getByRole('checkbox')).toHaveCount(0);
  });

  test('fits a 320 pixel phone screen with the list open, with boxes of at least 24 pixels', async ({ tools }) => {
    const { page, popup } = await openChecklist(tools);
    // A phone: 320 pixels wide, a finger as the main pointer (as in popup.spec.ts).
    await popup.setViewportSize({ width: 320, height: 640 });
    const cdp = await popup.context().newCDPSession(popup);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.bringToFront();
    await popup.reload();
    await popup.getByRole('button', { name: 'Show the checklist' }).click();
    await expect(popup.getByRole('checkbox')).toHaveCount(10);
    expect(await popup.evaluate(() => document.body.getBoundingClientRect().width)).toBe(320);
    const layout = await popup.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      smallBoxes: [...document.querySelectorAll('input[type="checkbox"]')]
        .map((box) => box.getBoundingClientRect())
        .filter((box) => box.width < 24 || box.height < 24).length,
    }));
    expect(layout.scrollWidth).toBe(layout.clientWidth);
    expect(layout.smallBoxes).toBe(0);
  });
});
