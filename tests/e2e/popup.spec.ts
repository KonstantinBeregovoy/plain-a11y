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
      smallButtons: [...document.querySelectorAll('button, a')]
        .map((control) => control.getBoundingClientRect())
        .filter((box) => box.width > 0 && (box.width < 24 || box.height < 24)).length,
      buttons: document.querySelectorAll('button').length,
    }));
    expect(layout.body).toBe(320);
    expect(layout.scrollWidth).toBe(layout.clientWidth);
    expect(layout.wider).toEqual([]);
    expect(layout.buttons).toBeGreaterThan(3);
    expect(layout.smallButtons).toBe(0);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`has no axe violations in the ${scheme} scheme with a result and its “Learn more” links (TASK-48)`, async ({ tools }) => {
      const page = await tools.open('aaa.html');
      const popup = await tools.popup();
      await tools.check(page, popup);
      await popup.emulateMedia({ colorScheme: scheme });
      await page.bringToFront();
      await popup.reload();
      await expect(popup.getByRole('link', { name: /^Learn more: / })).toHaveCount(4);
      await popup.evaluate(axeSource);
      const results = await popup.evaluate(
        async () => (await (window as unknown as AxeWindow).axe.run()) as AxeResults,
      );
      expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`)).toEqual([]);
    });
  }

  test('“Learn more” opens the rule in a new tab, from the keyboard too, and tells the website nothing (TASK-48)', async ({ tools }) => {
    const page = await tools.open('links.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await popup.reload();
    const link = popup.getByRole('link', { name: /^Learn more: Links with the same text/ });
    await expect(link).toBeVisible();
    // Until the link is pressed nothing is asked from the website. The test answers in its place.
    expect(tools.requests.filter((url) => url.includes('bereg.dev'))).toEqual([]);
    const context = popup.context();
    const seen: { url: string; referer: string | undefined }[] = [];
    await context.route('https://a11y-ext.bereg.dev/**', async (route) => {
      seen.push({ url: route.request().url(), referer: route.request().headers()['referer'] });
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Rules</title>' });
    });
    const address = popup.url();
    const opened = context.waitForEvent('page');
    await link.focus();
    await popup.keyboard.press('Enter');
    const tab = await opened;
    await tab.waitForLoadState();
    expect(tab.url()).toBe('https://a11y-ext.bereg.dev/rules#identical-links-same-purpose');
    expect(await tab.evaluate(() => [window.opener, document.referrer])).toEqual([null, '']);
    expect(popup.url()).toBe(address);
    const first = seen.find((request) => new URL(request.url).pathname === '/rules');
    expect(first).toBeDefined();
    expect(first?.referer).toBeUndefined();
    await tab.close();
    await context.unroute('https://a11y-ext.bereg.dev/**');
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
