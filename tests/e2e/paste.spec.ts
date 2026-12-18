import type { Page } from '@playwright/test';
import { expect, test } from './harness';

// TASK-39: password and one-time code fields whose inline onpaste cancels pasting.

const RULE = 'plain-paste-blocked';
const BLOCKED = ['#blocked-pass', '#blocked-code', '#form-pass', ['#shadow-host', '#shadow-pass']];
const ALLOWED = ['#login-name', '#harmless-pass', '#harmless-code', '#nickname', '#find', '#plain-pass'];

/**
 * Whether a paste into the field is cancelled by the page. The test sends the event itself,
 * to make sure the fixture says the truth; the extension never does this.
 */
function pasteCancelled(page: Page, target: string | string[]) {
  return page.evaluate((path) => {
    let root: Document | ShadowRoot = document;
    let element: Element | null = null;
    for (const selector of Array.isArray(path) ? path : [path]) {
      element = root.querySelector(selector);
      if (element?.shadowRoot) root = element.shadowRoot;
    }
    if (element === null) throw new Error(`No element ${String(path)}`);
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true });
    return !element.dispatchEvent(event);
  }, target);
}

test.describe('sign-in fields that block pasting (TASK-39)', () => {
  test('the fixture really blocks pasting where it says so', async ({ tools }) => {
    const page = await tools.open('paste.html');
    for (const target of BLOCKED) expect(await pasteCancelled(page, target), String(target)).toBe(true);
    for (const target of ['#harmless-pass', '#harmless-code', '#plain-pass']) {
      expect(await pasteCancelled(page, target), target).toBe(false);
    }
  });

  test('puts password and code fields that block pasting into the review, not into the issues', async ({ tools }) => {
    const page = await tools.open('paste.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items.map((item) => item.id)).not.toContain(RULE);
    expect(result.aaa.map((item) => item.id)).not.toContain(RULE);
    const item = result.review.find((entry) => entry.id === RULE);
    expect(item?.targets).toEqual(BLOCKED);
    for (const target of ALLOWED) expect(item?.targets, target).not.toContain(target);
    expect((await tools.highlight(popup, item?.targets ?? [])).found).toBe(BLOCKED.length);
    await tools.clearHighlight(popup);
  });

  test('does not run the handlers or change the page', async ({ tools }) => {
    const page = await tools.open('paste.html');
    const before = await tools.markup(page);
    await tools.check(page, await tools.popup());
    expect(await tools.markup(page)).toBe(before);
    expect(await page.evaluate(() => [Reflect.get(window, 'pasted'), Reflect.get(window, 'codePasted')])).toEqual([
      undefined,
      undefined,
    ]);
  });

  test('finds nothing to report on the other pages', async ({ tools }) => {
    const pages = [
      'basic.html',
      'clean.html',
      'review.html',
      'aaa.html',
      'mismatch.html',
      'shadow.html',
      'caret.html',
      'forms.html',
      'button-names.html',
      'focus.html',
      'focus-loss.html',
    ];
    for (const name of pages) {
      const page = await tools.open(name);
      const result = await tools.check(page, await tools.popup());
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all, name).not.toContain(RULE);
    }
  });
});
