import { expect, test } from './harness';

const RULE = 'plain-field-border-contrast';

test.describe('form field border below 3:1 (TASK-42)', () => {
  test('puts fields whose edge does not stand out into the review, never into the issues', async ({ tools }) => {
    const page = await tools.open('field-border.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    // axe cannot tell the text contrast over the gradient or under the box drawn over a field either.
    expect(result.review.map((item) => item.id).sort()).toEqual(['color-contrast', RULE, 'plain-field-forced-colors']);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(targets['color-contrast']).toEqual(['#outlined', '#gradient']);
    // Below 3:1, and the field over a gradient, which cannot be told.
    expect(targets[RULE]).toEqual([
      '#light-gray',
      '#no-border',
      '#underline-pale',
      '#oklch-pale',
      '#note',
      '#select-plain',
      '#dark-bad',
      '#pseudo-pale',
      '#in-card',
      '#gradient',
      ['#host', '#shadow-field'],
    ]);
    // Good now, but drawn only by a shadow or a fill, which forced colors remove (TASK-49).
    expect(targets['plain-field-forced-colors']).toEqual(['#ring', '#filled', '#hugged']);
  });

  test('does not move focus or change the page', async ({ tools }) => {
    const page = await tools.open('field-border.html');
    await page.locator('#dark-border').focus();
    const before = await tools.markup(page);
    await tools.check(page, await tools.popup());
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('dark-border');
    expect(await tools.markup(page)).toBe(before);
  });

  test('finds nothing on the other pages, whose fields have clear borders', async ({ tools }) => {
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
    ]) {
      const page = await tools.open(name);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all, name).not.toContain(RULE);
    }
  });
});
