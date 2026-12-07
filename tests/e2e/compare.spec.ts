import { expect, test } from './harness';

const ids = (items: { id: string }[]) => items.map((item) => item.id).sort();

test.describe('the comparison with the previous check, through the real path', () => {
  test('the first check of a tab has no comparison', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.comparison).toBeUndefined();
  });

  test('a problem fixed on the page is listed as fixed, the others as still there', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    const first = await tools.check(page, popup);
    await page.evaluate(() => {
      for (const image of document.querySelectorAll('img')) image.alt = 'A described picture';
    });
    const second = await tools.check(page, popup);
    expect(ids(second.comparison?.issues.fixed ?? [])).toEqual(['image-alt']);
    expect(second.comparison?.issues.added).toEqual([]);
    expect(Object.keys(second.comparison?.issues.before ?? {}).sort()).toEqual(
      ids(first.items).filter((id) => id !== 'image-alt'),
    );
    // The popup gets the same comparison with the kept result.
    expect((await tools.lastResult(page, popup))?.comparison).toEqual(second.comparison);
  });

  test('survives a reload of the page, which drops the shown result', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    const first = await tools.check(page, popup);
    await page.reload();
    await expect.poll(async () => tools.lastResult(page, popup)).toBeNull();
    const second = await tools.check(page, popup);
    expect(second.comparison?.issues.fixed).toEqual([]);
    expect(second.comparison?.issues.added).toEqual([]);
    expect(Object.keys(second.comparison?.issues.before ?? {}).sort()).toEqual(ids(first.items));
  });

  test('ignores the part after #, but not another address or another query', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.evaluate(() => {
      location.hash = '#part';
    });
    expect((await tools.check(page, popup)).comparison).toBeDefined();

    await page.goto(`${tools.baseUrl}/basic.html?other=1`);
    expect((await tools.check(page, popup)).comparison).toBeUndefined();

    await page.goto(`${tools.baseUrl}/clean.html`);
    expect((await tools.check(page, popup)).comparison).toBeUndefined();
  });

  test('compares with the last check of the tab only: another page in between starts again', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.goto(`${tools.baseUrl}/clean.html`);
    await tools.check(page, popup);
    await page.goto(`${tools.baseUrl}/basic.html`);
    expect((await tools.check(page, popup)).comparison).toBeUndefined();
  });

  test('belongs to its tab, stays in storage.session and is removed when the tab is closed', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    const other = await tools.open('basic.html');
    expect((await tools.check(other, popup)).comparison).toBeUndefined();

    const keys = await tools.storageKeys();
    expect(keys.session.filter((key) => key.startsWith('previous:'))).toHaveLength(2);
    expect(keys.local.filter((key) => key.startsWith('previous:'))).toEqual([]);

    await page.close();
    await other.close();
    await expect
      .poll(async () => (await tools.storageKeys()).session.filter((key) => key.startsWith('previous:')))
      .toEqual([]);
  });

  test('the popup shows the line, the marks and the fixed list', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    await tools.check(page, popup);
    await page.evaluate(() => {
      for (const image of document.querySelectorAll('img')) image.alt = 'A described picture';
    });
    await tools.check(page, popup);
    await page.bringToFront();
    await popup.reload();
    await expect(popup.getByText(/Since the check at .*, issues: 1 fixed, 0 new, 4 still there\./)).toBeVisible();
    await expect(popup.getByRole('heading', { name: 'Fixed since the previous check: 1' })).toBeVisible();
  });
});
