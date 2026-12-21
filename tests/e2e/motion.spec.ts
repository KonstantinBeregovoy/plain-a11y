import type { Page } from '@playwright/test';
import { expect, test } from './harness';

// TASK-41: endless motion while the page has no rule for reduced motion, shown under “AAA recommendations”.

const ids = (items: { id: string }[]) => items.map((item) => item.id).sort();
const motionIds = (items: { id: string }[]) => ids(items).filter((id) => id.startsWith('plain-motion-'));

/** What runs on the page: the play state of every animation, also inside shadow roots. */
const animations = (page: Page) =>
  page.evaluate(() => {
    const roots: (Document | ShadowRoot)[] = [document];
    document.querySelectorAll('*').forEach((element) => {
      if (element.shadowRoot) roots.push(element.shadowRoot);
    });
    return roots.flatMap((root) => root.getAnimations().map((animation) => animation.playState)).sort();
  });

/** Waits until the style sheet from the other address has started its animations. */
async function remoteLoaded(page: Page) {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(2);
}

test.describe('motion and reduced motion (TASK-41)', () => {
  test('puts endless motion into the AAA block, one item with every moving element', async ({ tools }) => {
    const page = await tools.open('motion.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(result.review).toEqual([]);
    expect(ids(result.aaa)).toEqual(['plain-motion-reduced']);
    expect(result.aaa[0]?.targets).toEqual(['#spinner', '#dots', '#slide', '#decor', ['#host', '#shadow-spin']]);
  });

  test('shows the item in the AAA block of the popup with the plain title', async ({ tools }) => {
    const page = await tools.open('motion.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByRole('heading', { name: 'AAA recommendations: 1' })).toBeVisible();
    await expect(popup.getByText('Moving parts do not calm down when a person asks for less motion')).toBeVisible();
  });

  test('does not pause or change the motion of the page, and emulates no media', async ({ tools }) => {
    const page = await tools.open('motion.html');
    // #once ends after three turns; wait for it, so that only the check could change a play state.
    await page.waitForTimeout(3500);
    const before = await animations(page);
    expect(before.filter((state) => state === 'running').length).toBeGreaterThan(5);
    await tools.check(page, await tools.popup());
    expect(await animations(page)).toEqual(before);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  });

  test('finds nothing when the page has a rule for reduced motion, whichever way it is written', async ({ tools }) => {
    for (const way of ['media', 'nested', 'no-preference', 'import', 'style-media', 'adopted', 'shadow']) {
      const page = await tools.open(`motion-handled.html?way=${way}`);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      expect(result.items, way).toEqual([]);
      expect([...result.review, ...result.aaa], way).toEqual([]);
    }
  });

  test('finds the same motion on that page when the rule is left out', async ({ tools }) => {
    const page = await tools.open('motion-handled.html?way=none');
    const result = await tools.check(page, await tools.popup());
    expect(ids(result.aaa)).toEqual(['plain-motion-reduced']);
    expect(result.aaa[0]?.targets).toEqual(['#spinner', ['#host', '#shadow-spin']]);
  });

  test('says “cannot tell” once when the style sheets that could hold the rule come from another address', async ({ tools }) => {
    const page = await tools.open('motion-remote.html');
    await expect.poll(() => tools.requests.some((url) => url.startsWith('http://localhost:') && url.endsWith('/motion-remote.css'))).toBe(true);
    await remoteLoaded(page);
    const result = await tools.check(page, await tools.popup());
    expect(result.items).toEqual([]);
    expect(ids(result.aaa)).toEqual(['plain-motion-styles-unreadable']);
    expect(result.aaa[0]?.targets).toEqual(['#remote-spinner', '#remote-other']);
    // The focus check cannot read that sheet either (TASK-34).
    expect(ids(result.review)).toEqual(['plain-focus-styles-unreadable']);
  });

  test('trusts a readable rule, or the media of the link, over the sheet it cannot read', async ({ tools }) => {
    for (const way of ['inline', 'link-media']) {
      const page = await tools.open(`motion-remote.html?way=${way}`);
      await remoteLoaded(page);
      const result = await tools.check(page, await tools.popup());
      expect(motionIds([...result.items, ...result.review, ...result.aaa]), way).toEqual([]);
    }
  });

  test('finds no motion item on the other pages', async ({ tools }) => {
    for (const name of [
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
      'focus-remote.html',
      'focus-loss.html',
    ]) {
      const page = await tools.open(name);
      const result = await tools.check(page, await tools.popup());
      expect(motionIds([...result.items, ...result.review, ...result.aaa]), name).toEqual([]);
    }
  });
});
