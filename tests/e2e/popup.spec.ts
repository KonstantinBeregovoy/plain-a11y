import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AxeResults } from 'axe-core';
import { expect, test } from './harness';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

type AxeWindow = { axe: { run(): Promise<AxeResults> } };

test.describe('the popup page in a real browser', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`has no axe violations in the ${scheme} scheme`, async ({ tools }) => {
      const popup = await tools.popup();
      await popup.emulateMedia({ colorScheme: scheme });
      await expect(popup.getByRole('button', { name: 'Check page' })).toBeVisible();
      // The page of an extension forbids injected scripts, so the source is evaluated directly.
      await popup.evaluate(axeSource);
      const results = await popup.evaluate(
        async () => (await (window as unknown as AxeWindow).axe.run()) as AxeResults,
      );
      expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`)).toEqual([]);
      expect(results.passes.length).toBeGreaterThan(5);
    });
  }

  test('lets the check button be reached and pressed with the keyboard', async ({ tools }) => {
    const popup = await tools.popup();
    await popup.keyboard.press('Tab');
    const focused = await popup.evaluate(() => document.activeElement?.textContent?.trim());
    expect(focused).toBe('Check page');
  });

  test('keeps the desktop width of 360 pixels with a mouse', async ({ tools }) => {
    const popup = await tools.popup();
    await expect(popup.getByRole('button', { name: 'Check page' })).toBeVisible();
    expect(await popup.evaluate(() => document.body.getBoundingClientRect().width)).toBe(360);
  });

  test('fits a narrow phone screen with a touch screen, with a result shown (Firefox for Android)', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    // A phone: 320 pixels wide, a finger as the main pointer (`pointer: coarse`).
    await popup.setViewportSize({ width: 320, height: 640 });
    const cdp = await popup.context().newCDPSession(popup);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByText('Issues found: 6 (5 kinds).')).toBeVisible();
    expect(await popup.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);

    const layout = await popup.evaluate(() => ({
      body: document.body.getBoundingClientRect().width,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      wider: [...document.querySelectorAll('body *')]
        .filter((element) => element.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((element) => element.tagName),
      smallButtons: [...document.querySelectorAll('button')]
        .map((button) => button.getBoundingClientRect())
        .filter((box) => box.width > 0 && (box.width < 24 || box.height < 24)).length,
      buttons: document.querySelectorAll('button').length,
    }));
    expect(layout.body).toBe(320);
    expect(layout.scrollWidth).toBe(layout.clientWidth);
    expect(layout.wider).toEqual([]);
    expect(layout.buttons).toBeGreaterThan(3);
    expect(layout.smallButtons).toBe(0);
  });

  test('the audit itself can fail: it reports a contrast problem that is made on purpose', async ({ tools }) => {
    const popup = await tools.popup();
    await popup.evaluate(() => {
      document.body.style.color = '#cccccc';
      document.body.style.backgroundColor = '#ffffff';
    });
    await popup.evaluate(axeSource);
    const results = await popup.evaluate(
      async () => (await (window as unknown as AxeWindow).axe.run()) as AxeResults,
    );
    expect(results.violations.map((violation) => violation.id)).toContain('color-contrast');
  });
});
