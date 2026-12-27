import type { Page } from '@playwright/test';
import { expect, test } from './harness';

const FOCUS_RULE = 'plain-focus-forced-colors';
const FIELD_RULE = 'plain-field-forced-colors';

/** Elements of the fixture whose focus sign is gone in forced colors. */
const FOCUS_LOST = [
  '#shadow',
  '#shadow-link',
  '#tint',
  '#gradient',
  '#border-color',
  '#same-border',
  '#shadow-var',
  '#tint-var',
  '#after-tint',
  '#media-weak',
  '#nested',
];
/**
 * Found too: the transparent outline is there without focus as well, so in Firefox nothing changes.
 * Chromium recolors it on focus by itself, so the picture is not compared here.
 */
const ALWAYS_OUTLINED = '#always-outline';
const FOCUS_KEPT = [
  '#clear-outline',
  '#new-border',
  '#wide-border',
  '#underline',
  '#image',
  '#border-var',
  '#system',
  '#after-line',
  '#media-outline',
  '#media-screen',
  '#only-none',
  '#own-colors',
  '#own-on-focus',
  '#media-own',
  '#own-inline',
  '#default',
];
const FIELDS_LOST = ['#f-ring', '#f-fill', '#f-note', '#f-select', '#f-bar', '#f-media-tint'];
const FIELDS_KEPT = ['#f-clear-border', '#f-clear-line', '#f-border-bar', '#f-media', '#f-media-bar', '#f-own', '#f-own-inline'];

/** The part of the page with an element and a little around it, as a picture. */
async function picture(page: Page, selector: string): Promise<string> {
  const box = await page.locator(selector).boundingBox();
  if (box === null) throw new Error(`${selector} has no box`);
  const clip = { x: Math.max(0, box.x - 10), y: box.y - 10, width: box.width + 20, height: box.height + 20 };
  return (await page.screenshot({ clip, animations: 'disabled' })).toString('base64');
}

/** True when keyboard focus changes what is drawn. */
async function focusShows(page: Page, selector: string): Promise<boolean> {
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
  await element.evaluate((node) => (node as HTMLElement).blur());
  const without = await picture(page, selector);
  await element.evaluate((node) => (node as HTMLElement).focus());
  await expect(element).toBeFocused();
  return (await picture(page, selector)) !== without;
}

/** True when a field, without any text, or a bar around it, is drawn at all. */
async function edgeShows(page: Page, selector: string): Promise<boolean> {
  const field = page.locator(selector);
  await field.scrollIntoViewIfNeeded();
  await field.evaluate((node) => node.querySelectorAll('option').forEach((option) => (option.textContent = '')));
  const drawn = await picture(page, selector);
  await field.evaluate((node) => {
    const bar = node.closest('.bar') ?? node;
    (bar as HTMLElement).style.visibility = 'hidden';
  });
  return (await picture(page, selector)) !== drawn;
}

test.describe('what disappears in forced colors (TASK-49)', () => {
  test('puts lost focus signs and lost field edges into the review, never into the issues', async ({ tools }) => {
    const page = await tools.open('forced-colors.html');
    const result = await tools.check(page, await tools.popup());
    expect(result.items).toEqual([]);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(targets[FOCUS_RULE]).toHaveLength(FOCUS_LOST.length + 2);
    expect(targets).toEqual({
      [FOCUS_RULE]: expect.arrayContaining([...FOCUS_LOST, ALWAYS_OUTLINED, ['#host', '#in-shadow']]),
      [FIELD_RULE]: FIELDS_LOST,
      // Without any sign or edge they belong to the older rules, and only to them.
      'plain-focus-outline-removed': ['#nothing'],
      'plain-field-border-contrast': ['#f-nothing'],
    });
    // No success criterion is about forced colors.
    for (const id of [FOCUS_RULE, FIELD_RULE]) {
      expect(result.review.find((item) => item.id === id)?.wcag).toEqual([]);
    }
  });

  test('is right about focus: found signs are visible now and gone in forced colors, the others stay', async ({ tools }) => {
    const page = await tools.open('forced-colors.html');
    for (const selector of [...FOCUS_LOST, '#in-shadow']) {
      expect(await focusShows(page, selector), `${selector} now`).toBe(true);
    }
    await page.emulateMedia({ forcedColors: 'active' });
    for (const selector of [...FOCUS_LOST, '#in-shadow']) {
      expect(await focusShows(page, selector), `${selector} in forced colors`).toBe(false);
    }
    for (const selector of [...FOCUS_KEPT, '#in-shadow-ok']) {
      expect(await focusShows(page, selector), `${selector} in forced colors`).toBe(true);
    }
  });

  test('is right about fields: found edges are visible now and gone in forced colors, the others stay', async ({ tools }) => {
    const now = await tools.open('forced-colors.html');
    for (const selector of FIELDS_LOST) expect(await edgeShows(now, selector), `${selector} now`).toBe(true);
    const page = await tools.open('forced-colors.html');
    await page.emulateMedia({ forcedColors: 'active' });
    for (const selector of FIELDS_LOST) {
      expect(await edgeShows(page, selector), `${selector} in forced colors`).toBe(false);
    }
    for (const selector of FIELDS_KEPT) {
      expect(await edgeShows(page, selector), `${selector} in forced colors`).toBe(true);
    }
  });

  test('does not move focus or change the page', async ({ tools }) => {
    const page = await tools.open('forced-colors.html');
    await page.locator('#shadow').focus();
    const before = await tools.markup(page);
    await tools.check(page, await tools.popup());
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('shadow');
    expect(await tools.markup(page)).toBe(before);
  });

  test('finds nothing on pages that keep the browser styles or draw borders', async ({ tools }) => {
    for (const name of ['basic.html', 'clean.html', 'review.html', 'aaa.html', 'forms.html', 'button-names.html', 'shadow.html']) {
      const page = await tools.open(name);
      const result = await tools.check(page, await tools.popup());
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all, name).not.toContain(FOCUS_RULE);
      expect(all, name).not.toContain(FIELD_RULE);
    }
  });
});
