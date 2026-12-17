import type { Page } from '@playwright/test';
import type { CheckResponse } from '../../src/report/messages';
import { expect, test } from './harness';

// TASK-37: lost focus is watched from the first check until the page is reloaded.

const LOST = 'plain-focus-lost';
/** Longer than the grace time of the watch (FOCUS_LOSS_GRACE_MS). */
const SETTLE_MS = 1500;

type Result = Extract<CheckResponse, { ok: true }>;
const lostItem = (result: Result) => result.review.find((item) => item.id === LOST);

/** Focuses an element and presses Enter on it, as a keyboard user would. */
async function press(page: Page, selector: string) {
  await page.bringToFront();
  await page.locator(selector).first().focus();
  await page.keyboard.press('Enter');
}

async function settle(page: Page) {
  await page.waitForTimeout(SETTLE_MS);
}

const focused = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (active === null || active === document.body) return 'body';
    return active.id || active.textContent?.trim() || active.localName;
  });

test.describe('lost focus (TASK-37)', () => {
  test('starts watching at the first check and reports nothing while nothing disappears', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    const before = Date.now();
    const result = await tools.check(page, popup);
    expect(result.focusWatchSince).toBeGreaterThanOrEqual(before);
    expect(lostItem(result)).toBeUndefined();
    expect(result.items.map((item) => item.id)).not.toContain(LOST);
    // A second check keeps the same watch.
    const again = await tools.check(page, popup);
    expect(again.focusWatchSince).toBe(result.focusWatchSince);
  });

  test('reports rows deleted with the keyboard that leave focus on the page, and shows the list', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await press(page, '#bad-list .delete');
    await settle(page);
    expect(await focused(page)).toBe('body');
    await press(page, '#bad-list .delete');
    await settle(page);
    const result = await tools.check(page, popup);
    const item = lostItem(result);
    expect(item?.nodeCount).toBe(2);
    expect(item?.targets).toEqual(['[id="bad-list"]']);
    expect(result.items.map((issue) => issue.id)).not.toContain(LOST);
    expect((await tools.highlight(popup, item?.targets ?? [])).found).toBe(1);
    await tools.clearHighlight(popup);
  });

  test('reports a loss at once when the person presses Tab from the start of the page', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await press(page, '#bad-list .delete');
    // Well within the grace time: focus moves from the start of the page to its first link or button.
    await page.waitForTimeout(100);
    await page.keyboard.press('Tab');
    await settle(page);
    expect(await focused(page)).not.toBe('body');
    expect(lostItem(await tools.check(page, popup))?.nodeCount).toBe(1);
  });

  test('reports a row deleted with the mouse too: a click gives the button focus', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await page.locator('#bad-list .delete').first().click();
    await settle(page);
    const item = lostItem(await tools.check(page, popup));
    expect(item?.nodeCount).toBe(1);
  });

  test('reports nothing when the page moves focus, at once or a moment later', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    // The next row, then the heading of the empty list.
    await press(page, '#good-list .delete');
    expect(await focused(page)).toBe('Delete order 2');
    await page.keyboard.press('Enter');
    expect(await focused(page)).toBe('good-heading');
    // The same 300 ms later.
    await press(page, '#late-list .delete');
    await settle(page);
    expect(await focused(page)).toBe('Delete note 2');
    await page.keyboard.press('Enter');
    await settle(page);
    expect(await focused(page)).toBe('late-heading');
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
  });

  test('reports a confirmation dialog that removes the row of its own button, but not one that is cancelled', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    // Cancelled: the browser puts focus back on the button that opened the dialog.
    await press(page, '#dialog-list .ask');
    expect(await focused(page)).toBe('confirm-yes');
    await page.locator('#confirm-no').focus();
    await page.keyboard.press('Enter');
    await settle(page);
    expect(await focused(page)).toBe('Delete file 1');
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
    // Confirmed: the button is gone, so focus falls back to the page.
    await press(page, '#dialog-list .ask');
    await page.keyboard.press('Enter');
    await settle(page);
    expect(await focused(page)).toBe('body');
    const item = lostItem(await tools.check(page, popup));
    expect(item?.nodeCount).toBe(1);
    // The button in the closed dialog is hidden; the nearest visible part around it is shown.
    expect(item?.targets).toEqual(['[id="dialog-section"]']);
  });

  test('reports a button that hides itself', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await press(page, '#hide-tip');
    await settle(page);
    expect(lostItem(await tools.check(page, popup))?.targets).toEqual(['[id="panel"]']);
  });

  test('reports a row deleted inside a shadow root, with a path to the list', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await press(page, '#shadow-host button');
    await settle(page);
    const item = lostItem(await tools.check(page, popup));
    expect(item?.targets).toEqual([['[id="shadow-host"]', 'ul']]);
    expect((await tools.highlight(popup, item?.targets ?? [])).found).toBe(1);
    await tools.clearHighlight(popup);
  });

  test('does not report a click on an empty spot, a blur, Tab out of the page or a move to another page of the site', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await page.locator('#plain').focus();
    const area = await page.locator('#empty-area').boundingBox();
    if (area === null) throw new Error('no empty area');
    await page.mouse.click(area.x + 20, area.y + 60);
    await settle(page);
    expect(await focused(page)).toBe('body');
    await page.locator('#plain').focus();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await settle(page);
    expect(await focused(page)).toBe('body');
    await page.locator('#plain').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await settle(page);
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
    // The link and its part of the page go away with the move, and come back to the first address.
    await press(page, '#spa-link');
    await settle(page);
    expect(page.url()).toContain('?page=2');
    expect(await focused(page)).toBe('body');
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
    await page.goBack();
    expect(page.url()).not.toContain('?page=2');
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
  });

  test('gives the page the whole grace time even when the page changed earlier', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await page.locator('#late-list .delete').first().focus();
    await page.evaluate(() => document.body.classList.add('changed'));
    await page.waitForTimeout(800);
    // A click from a script: no key or pointer event that would decide at once.
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('#late-list .delete')?.click());
    await settle(page);
    expect(await focused(page)).toBe('Delete note 2');
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
  });

  test('does not report an element that lost focus to a click and was removed later', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await page.locator('#bad-list .delete').first().focus();
    const area = await page.locator('#empty-area').boundingBox();
    if (area === null) throw new Error('no empty area');
    await page.mouse.click(area.x + 20, area.y + 60);
    await settle(page);
    await page.evaluate(() => document.querySelector('#bad-list li')?.remove());
    await settle(page);
    expect(lostItem(await tools.check(page, popup))).toBeUndefined();
  });

  test('sees nothing before the first check and forgets everything when the page is reloaded', async ({ tools }) => {
    const page = await tools.open('focus-loss.html');
    const popup = await tools.popup();
    await press(page, '#bad-list .delete');
    await settle(page);
    const first = await tools.check(page, popup);
    expect(lostItem(first)).toBeUndefined();
    await press(page, '#bad-list .delete');
    await settle(page);
    expect(lostItem(await tools.check(page, popup))?.nodeCount).toBe(1);
    await page.reload();
    const fresh = await tools.check(page, popup);
    expect(lostItem(fresh)).toBeUndefined();
    expect(fresh.focusWatchSince).toBeGreaterThan(first.focusWatchSince ?? 0);
  });
});
