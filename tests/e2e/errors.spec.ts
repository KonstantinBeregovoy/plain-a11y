import { expect, test } from './harness';

// TASK-40: a field marked invalid without a visible error text linked to it.

const RULE = 'plain-error-not-linked';
const ids = (items: { id: string }[]) => items.map((item) => item.id).sort();

test.describe('error text not linked to its field (TASK-40)', () => {
  test('puts invalid fields without a visible linked error into the review, never into the issues', async ({ tools }) => {
    const page = await tools.open('errors.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items.map((item) => item.id)).not.toContain(RULE);
    const item = result.review.find((entry) => entry.id === RULE);
    expect(item?.targets).toEqual([
      '#no-link',
      '#hidden-target',
      '#hidden-parent',
      '#empty-target',
      '#missing-id',
      '#select-bad',
      '#custom-bad',
      '#live-only',
      '#errmsg-hidden',
      ['#host', '#shadow-bad'],
    ]);
  });

  test('leaves the rest of the page to axe-core: it reports only the references it already checks', async ({ tools }) => {
    const page = await tools.open('errors.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    // aria-errormessage to a hidden element is an issue for axe-core. An id that is not found in the
    // tree of the field (missing, or outside its shadow root) is a review for axe-core.
    expect(ids(result.items)).toEqual(['aria-valid-attr-value']);
    expect(result.items[0]?.targets).toEqual(['#errmsg-hidden']);
    expect(ids(result.review)).toEqual(['aria-valid-attr-value', RULE]);
    expect(result.review.find((entry) => entry.id === 'aria-valid-attr-value')?.targets).toEqual([
      '#missing-id',
      ['#host', '#shadow-bad'],
    ]);
    expect(result.aaa).toEqual([]);
  });

  test('finds no error text item on the other pages', async ({ tools }) => {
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
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((entry) => entry.id);
      expect(all, name).not.toContain(RULE);
    }
  });
});
