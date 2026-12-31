import { expect, test } from './harness';

const ids = (items: { id: string }[]) => items.map((item) => item.id).sort();

test.describe('the check, through the real path', () => {
  test('finds the five expected rules on basic.html', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(ids(result.items)).toEqual(['color-contrast', 'image-alt', 'label', 'link-name', 'target-size']);
    expect(result.url).toBe(`${tools.baseUrl}/basic.html`);
    for (const item of result.items) expect(item.targets.length, item.id).toBeGreaterThan(0);
  });

  test('puts a name that differs from the visible text into the review, not into the issues', async ({ tools }) => {
    const page = await tools.open('mismatch.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(ids(result.review)).toEqual(['label-content-name-mismatch']);
  });

  test('finds nothing on a page without problems, and does not claim anything else', async ({ tools }) => {
    const page = await tools.open('clean.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(result.aaa).toEqual([]);
  });

  test('puts what axe cannot decide into the review list, not into the issues', async ({ tools }) => {
    const page = await tools.open('review.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(ids(result.review)).toEqual(['color-contrast', 'video-caption']);
  });

  test('keeps AAA recommendations apart from the issues', async ({ tools }) => {
    const page = await tools.open('aaa.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(ids(result.aaa)).toEqual(['color-contrast-enhanced', 'identical-links-same-purpose']);
    expect(result.items.map((item) => item.id)).not.toContain('color-contrast-enhanced');
  });

  test('lists every link with the same text and another address, and outlines all of them (TASK-48)', async ({ tools }) => {
    const page = await tools.open('links.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(result.review).toEqual([]);
    expect(ids(result.aaa)).toEqual(['identical-links-same-purpose']);
    const [item] = result.aaa;
    expect(item?.targets).toEqual(['#pricing', '#careers', '#news', '#more-next', '#more-last']);
    expect(item?.nodeCount).toBe(5);
    const before = await tools.markup(page);
    expect((await tools.highlight(popup, item?.targets ?? [])).found).toBe(5);
    expect(await tools.outlined(page)).toBe(5);
    await tools.clearHighlight(popup);
    expect(await tools.markup(page)).toBe(before);
  });

  test('puts styled text cursors into the review, one item per kind and only for text fields (TASK-28, TASK-35)', async ({ tools }) => {
    const page = await tools.open('caret.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(ids(result.review)).toEqual(['plain-caret-animation', 'plain-caret-contrast', 'plain-caret-hidden']);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(targets['plain-caret-hidden']).toEqual(['#hidden', '#oklch-hidden', '#mix-hidden']);
    expect(targets['plain-caret-contrast']).toEqual(['#pale', '#oklch-pale', '#dark']);
    expect(targets['plain-caret-animation']).toEqual(['#note', '#blink']);
  });

  test('gives the same caret items whatever frame of the blink animation the check meets (TASK-36)', async ({ tools }) => {
    // @keyframes blink makes the caret transparent from 500 to 1000 ms of each second. Only the test
    // stops the animations on one frame; the check itself never changes the page.
    for (const moment of [250, 750]) {
      const page = await tools.open('caret.html');
      await page.evaluate((time) => {
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = time;
        }
      }, moment);
      expect(await page.locator('#blink').evaluate((field) => getComputedStyle(field).caretColor)).toBe(
        moment === 750 ? 'rgba(0, 0, 0, 0)' : 'rgb(0, 0, 0)',
      );
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
      expect(targets['plain-caret-hidden'], `${moment} ms`).toEqual(['#hidden', '#oklch-hidden', '#mix-hidden']);
      expect(targets['plain-caret-animation'], `${moment} ms`).toEqual(['#note', '#blink']);
    }
  });

  test('reports buttons and links named by icons: no name is an issue, a name only from an SVG title goes to the review (TASK-30)', async ({ tools }) => {
    const page = await tools.open('button-names.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(ids(result.items)).toEqual(['button-name', 'image-alt', 'link-name']);
    const targets = Object.fromEntries(result.items.map((item) => [item.id, item.targets]));
    expect(targets['button-name']).toEqual(['#case-b', '#case-c', '#case-f', '#case-i', '#case-i2', '#case-i3']);
    expect(targets['image-alt']).toEqual(['#case-c > img']);
    expect(targets['link-name']).toEqual(['#case-l3']);
    expect(ids(result.review)).toEqual(['plain-svg-title-name']);
    expect(result.review[0]?.targets).toEqual(['#case-d', '#case-d2', '#case-d4', '#case-l1', '#case-l4']);
  });

  test('puts placeholders used as labels or hints and sign-in fields without autocomplete into the review (TASK-32, TASK-33)', async ({ tools }) => {
    const page = await tools.open('forms.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(ids(result.review)).toEqual([
      'plain-contact-autocomplete',
      'plain-password-autocomplete',
      'plain-placeholder-hint',
      'plain-placeholder-label',
      'plain-username-autocomplete',
    ]);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(targets['plain-placeholder-label']).toEqual(['#ph-email', '#ph-note', '#ph-date-only']);
    expect(targets['plain-placeholder-hint']).toEqual(['#birth', '#code', '#birth-de']);
    expect(targets['plain-password-autocomplete']).toEqual(['#login-pass', '#off-pass']);
    expect(targets['plain-username-autocomplete']).toEqual(['#login-name', '#off-name']);
    // An email field that only asks for an email, not a sign-in name (TASK-50).
    expect(targets['plain-contact-autocomplete']).toEqual(['#ph-email']);
  });

  test('puts email and phone fields without autocomplete and fields that share a label into the review (TASK-50)', async ({ tools }) => {
    const page = await tools.open('contact-labels.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    // `#named-to` has two labels, which axe itself asks to look at.
    expect(ids(result.review)).toEqual([
      'form-field-multiple-labels',
      'plain-contact-autocomplete',
      'plain-placeholder-label',
      'plain-shared-label',
    ]);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(targets['plain-contact-autocomplete']).toEqual(['#mail-none', '#tel-off', '#mail-on', '#tel-empty']);
    expect(targets['plain-shared-label']).toEqual(['#range-to', '#number', '#age', '#unit']);
    expect(targets['plain-placeholder-label']).toEqual(['#date-to']);
    // Chrome really gives these fields no name.
    for (const id of ['#range-to', '#number', '#age']) {
      await expect(page.locator(id), id).toHaveAccessibleName('');
    }
    await expect(page.locator('#range-from')).toHaveAccessibleName('Price range');
  });

  test('finds no placeholder or autocomplete item on the other pages', async ({ tools }) => {
    const formRules = [
      'plain-placeholder-label',
      'plain-placeholder-hint',
      'plain-password-autocomplete',
      'plain-username-autocomplete',
      'plain-contact-autocomplete',
      'plain-shared-label',
    ];
    for (const name of ['basic.html', 'clean.html', 'review.html', 'aaa.html', 'mismatch.html', 'shadow.html', 'caret.html', 'button-names.html']) {
      const page = await tools.open(name);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all.filter((id) => formRules.includes(id)), name).toEqual([]);
    }
  });

  test('finds no icon name to review on the other pages', async ({ tools }) => {
    for (const name of ['basic.html', 'clean.html', 'review.html', 'aaa.html', 'mismatch.html', 'shadow.html', 'caret.html', 'forms.html']) {
      const page = await tools.open(name);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all, name).not.toContain('plain-svg-title-name');
    }
  });

  test('finds no cursor problem on pages that do not style the cursor', async ({ tools }) => {
    for (const name of ['basic.html', 'clean.html']) {
      const page = await tools.open(name);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all.filter((id) => id.startsWith('plain-')), name).toEqual([]);
    }
  });

  test('puts focusable elements whose focus outline is taken away without another sign into the review (TASK-34)', async ({ tools }) => {
    const page = await tools.open('focus.html');
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    const targets = Object.fromEntries(result.review.map((item) => [item.id, item.targets]));
    expect(Object.keys(targets).sort()).toEqual(['plain-focus-forced-colors', 'plain-focus-outline-removed']);
    expect(targets['plain-focus-outline-removed']).toEqual([
      '#removed',
      '#zero',
      '#transparent',
      '#global',
      '#inline',
      '#nested',
      '#layered',
      '#hover-only',
      '#card',
      '#media-on',
      ['#host', '#shadow-removed'],
    ]);
    // Signs drawn only with a shadow, a background or a border color, which forced colors remove (TASK-49).
    expect(targets['plain-focus-forced-colors']).toHaveLength(6);
    expect(targets['plain-focus-forced-colors']).toEqual(
      expect.arrayContaining(['#with-shadow', '#bordered', '#bg', '#utility', '#nest-sign', ['#host', '#shadow-ok']]),
    );
  });

  test('says once that a style sheet from another address could not be read for the focus check (TASK-34)', async ({ tools }) => {
    const page = await tools.open('focus-remote.html');
    // The sheet really came from the other address, so the browser has it but will not let a script read it.
    await expect.poll(() => tools.requests.some((url) => url.startsWith('http://localhost:') && url.endsWith('/focus-remote.css'))).toBe(true);
    const popup = await tools.popup();
    const result = await tools.check(page, popup);
    expect(result.items).toEqual([]);
    expect(ids(result.review)).toEqual(['plain-focus-styles-unreadable']);
    expect(result.review[0]?.targets).toEqual(['html']);
  });

  test('does not move focus, and finds no focus item on the other pages', async ({ tools }) => {
    for (const name of ['basic.html', 'clean.html', 'review.html', 'aaa.html', 'mismatch.html', 'shadow.html', 'caret.html', 'forms.html', 'button-names.html']) {
      const page = await tools.open(name);
      const popup = await tools.popup();
      const result = await tools.check(page, popup);
      const all = [...result.items, ...result.review, ...result.aaa].map((item) => item.id);
      expect(all.filter((id) => id.startsWith('plain-focus-')), name).toEqual([]);
    }
    const page = await tools.open('focus.html');
    await page.locator('#with-shadow').focus();
    await tools.check(page, await tools.popup());
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('with-shadow');
  });

  test('can be run again on the same tab without injecting a second listener', async ({ tools }) => {
    const page = await tools.open('basic.html');
    const popup = await tools.popup();
    const first = await tools.check(page, popup);
    const second = await tools.check(page, popup);
    expect(ids(second.items)).toEqual(ids(first.items));
  });
});
