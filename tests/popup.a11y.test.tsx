// @vitest-environment jsdom
import axe from 'axe-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeRule, rulePageUrl } from '../src/dictionary/dictionary';
import { App } from '../src/popup/App';
import { compareChecks } from '../src/report/compare';
import type { CheckResponse, StoredCheck } from '../src/report/messages';
import type { ViolationItem } from '../src/report/violations';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ITEMS: ViolationItem[] = [
  { id: 'image-alt', help: 'h', impact: 'critical', nodeCount: 2, targets: ['img'] },
  { id: 'color-contrast', help: 'h', impact: 'serious', nodeCount: 1, targets: ['p'] },
  { id: 'label', help: 'h', impact: 'critical', nodeCount: 1, targets: ['input'] },
  { id: 'heading-order', help: 'h', impact: 'moderate', nodeCount: 1, targets: [] },
  { id: 'brand-new-rule', help: 'Some new rule', impact: 'minor', nodeCount: 1, targets: ['a'] },
];

const REVIEW: ViolationItem[] = [
  { id: 'color-contrast', help: 'h', impact: 'unknown', nodeCount: 2, targets: ['p'] },
  { id: 'image-alt', help: 'h', impact: 'unknown', nodeCount: 1, targets: ['img'] },
  { id: 'video-caption', help: 'h', impact: 'unknown', nodeCount: 1, targets: ['video'] },
];

const AAA_ITEMS: ViolationItem[] = [
  { id: 'color-contrast-enhanced', help: 'h', impact: 'minor', nodeCount: 2, targets: ['p'] },
  { id: 'meta-refresh-no-exceptions', help: 'h', impact: 'minor', nodeCount: 1, targets: [] },
];

/** Stands in for chrome.storage.local, reset before every test. */
let store: Record<string, unknown> = {};

let container: HTMLDivElement;
let root: Root;
let respond: () => Promise<CheckResponse>;
/** What the service worker keeps for the open tab; null means nothing. */
let kept: StoredCheck | null = null;

function stubBrowser() {
  vi.stubGlobal('browser', {
    runtime: {
      connect: () => ({ disconnect: () => undefined }),
      sendMessage: async (message: { type: string }) => {
        if (message.type === 'run-check') return respond();
        if (message.type === 'get-last-result') return { ok: true, result: kept };
        if (message.type === 'highlight') return { ok: true, found: 1 };
        return { ok: true, found: 0 };
      },
    },
    storage: {
      local: {
        get: async (key: string) => (key in store ? { [key]: store[key] } : {}),
        set: async (items: Record<string, unknown>) => {
          Object.assign(store, items);
        },
      },
    },
  });
}

async function mount() {
  await act(async () => {
    root.render(<App />);
  });
}

async function clickByName(name: string) {
  const button = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name,
  );
  expect(button, name).toBeDefined();
  await act(async () => {
    button?.click();
  });
}

async function violationsOf(): Promise<string[]> {
  // jsdom has no layout, so contrast is checked in a real browser
  // (docs/a11y-checklist.md). Here we check structure and labels.
  const results = await axe.run(document, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`,
  );
}

beforeEach(() => {
  store = {};
  kept = null;
  stubBrowser();
  document.documentElement.lang = 'ru';
  document.title = 'Plain A11y';
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  respond = async () => ({
    ok: true,
    url: 'https://example.com/',
    items: ITEMS,
    review: [],
    aaa: [],
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('axe on the popup UI', () => {
  it('empty state', async () => {
    await mount();
    expect(container.textContent).toContain('Check page');
    expect(await violationsOf()).toEqual([]);
  });

  it('shows the AA logo as a decorative image next to the title', async () => {
    await mount();
    const heading = container.querySelector('h1');
    expect(heading?.textContent).toBe('Plain A11y');
    const logo = heading?.querySelector('img');
    expect(logo?.getAttribute('src')).toBe('/icon/48.png');
    expect(logo?.getAttribute('alt')).toBe('');
  });

  it('loading state', async () => {
    respond = () => new Promise(() => undefined);
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Checking');
    expect(await violationsOf()).toEqual([]);
  });

  it('result with all groups and a highlight', async () => {
    await mount();
    await clickByName('Check page');
    expect(container.querySelectorAll('li').length).toBe(ITEMS.length);
    expect(await violationsOf()).toEqual([]);

    await clickByName('Show on page');
    expect(container.querySelector('[aria-pressed="true"]')).not.toBeNull();
    expect(await violationsOf()).toEqual([]);
  });

  it('result without issues', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: [],
      review: [],
      aaa: [],
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('No issues found.');
    expect(await violationsOf()).toEqual([]);
  });

  it('error state', async () => {
    respond = async () => ({ ok: false, error: 'Could not find the open tab.' });
    await mount();
    await clickByName('Check page');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not check the page',
    );
    expect(await violationsOf()).toEqual([]);
  });

  it('keeps focus on the check button while the check is running', async () => {
    let calls = 0;
    respond = () => {
      calls += 1;
      return new Promise(() => undefined);
    };
    await mount();
    const button = container.querySelector('button');
    button?.focus();
    await clickByName('Check page');
    expect(document.activeElement).toBe(button);
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(button?.disabled).toBe(false);

    // Pressing again during the check does not start a second check.
    await clickByName('Check page');
    expect(calls).toBe(1);
  });

  it('result with issues and a manual review section', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: REVIEW,
      aaa: [],
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Issues found: 6 (5 kinds).');
    expect(container.textContent).toContain('Needs manual review: 3');
    expect(container.querySelector('#review-heading')?.textContent).toBe(
      'Needs manual review: 3',
    );
    expect(await violationsOf()).toEqual([]);
  });

  it('no issues but items to review', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: [],
      review: REVIEW,
      aaa: [],
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('No issues found.');
    expect(container.textContent).toContain('Needs manual review: 3');
    expect(container.querySelector('fieldset')).not.toBeNull();
    expect(await violationsOf()).toEqual([]);
  });

  it('highlights the review copy of a rule without pressing the issue copy', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: REVIEW,
      aaa: [],
    });
    await mount();
    await clickByName('Check page');
    const buttons = [
      ...container.querySelectorAll<HTMLButtonElement>(
        'button[aria-label="Show on page: Image has no text description"]',
      ),
    ];
    expect(buttons).toHaveLength(2); // one among the issues, one among the review items
    const reviewButton = buttons[1];
    expect(reviewButton?.closest('section')?.getAttribute('aria-labelledby')).toBe(
      'review-heading',
    );
    expect(buttons[0]?.closest('section')?.getAttribute('aria-labelledby')).not.toBe(
      'review-heading',
    );
    await act(async () => {
      reviewButton?.click();
    });
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('false');
    expect(buttons[1]?.getAttribute('aria-pressed')).toBe('true');
    expect(await violationsOf()).toEqual([]);
  });

  it('keeps the role filter working for the review section', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: REVIEW,
      aaa: [],
    });
    await mount();
    await clickByName('Check page');
    const design = container.querySelector<HTMLInputElement>('input[value="design"]');
    await act(async () => {
      design?.click();
    });
    expect(container.querySelector('#review-heading')?.textContent).toBe(
      'Needs manual review: 1',
    );
  });

  it('result with an AAA recommendations block at the bottom', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: REVIEW,
      aaa: AAA_ITEMS,
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Issues found: 6 (5 kinds).');
    expect(container.querySelector('#aaa-heading')?.textContent).toBe(
      'AAA recommendations: 2',
    );
    // The last section of the result; only the manual checklist (TASK-45) comes after it.
    const sections = [...container.querySelectorAll('section:not(.checklist)')];
    expect(sections.at(-1)?.getAttribute('aria-labelledby')).toBe('aaa-heading');
    expect(container.querySelector('section:last-of-type')?.classList.contains('checklist')).toBe(true);
    expect(container.textContent).toContain('not counted as issues');
    expect(await violationsOf()).toEqual([]);
  });

  it('hides the AAA block with a button that keeps focus and offers to show it again', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: [],
      aaa: AAA_ITEMS,
    });
    await mount();
    await clickByName('Check page');
    const button = [...container.querySelectorAll('button')].find(
      (candidate) => candidate.textContent === 'Hide AAA recommendations',
    );
    expect(button).toBeDefined();
    button?.focus();
    await act(async () => {
      button?.click();
    });
    expect(button?.textContent).toBe('Show AAA recommendations (2)');
    expect(document.activeElement).toBe(button);
    expect(container.querySelector('#aaa-heading')?.closest('section')?.querySelector('ul')).toBeNull();
    expect(container.textContent).toContain('Hidden.');
    expect(container.textContent).toContain('AAA recommendations hidden.');
    expect(await violationsOf()).toEqual([]);

    await act(async () => {
      button?.click();
    });
    expect(button?.textContent).toBe('Hide AAA recommendations');
    expect(container.querySelector('#aaa-heading')?.closest('section')?.querySelector('ul')).not.toBeNull();
    expect(await violationsOf()).toEqual([]);
  });

  it('remembers that the AAA block was hidden when the popup is opened again', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: ITEMS,
      review: [],
      aaa: AAA_ITEMS,
    });
    await mount();
    await clickByName('Check page');
    await clickByName('Hide AAA recommendations');
    expect(store.showAaa).toBe(false);

    await act(async () => root.unmount());
    root = createRoot(container);
    await mount();
    await clickByName('Check page');
    expect(
      [...container.querySelectorAll('button')].some(
        (candidate) => candidate.textContent === 'Show AAA recommendations (2)',
      ),
    ).toBe(true);
  });

  it('shows only AAA recommendations when there are no issues, and the filter still applies', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: [],
      review: [],
      aaa: AAA_ITEMS,
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('No issues found.');
    expect(container.querySelector('#aaa-heading')?.textContent).toBe(
      'AAA recommendations: 2',
    );
    const design = container.querySelector<HTMLInputElement>('input[value="design"]');
    await act(async () => {
      design?.click();
    });
    expect(container.querySelector('#aaa-heading')?.textContent).toBe(
      'AAA recommendations: 1',
    );
    expect(await violationsOf()).toEqual([]);
  });

  it('shows no AAA block when axe found no AAA problems', async () => {
    await mount();
    await clickByName('Check page');
    expect(container.querySelector('#aaa-heading')).toBeNull();
  });

  it('explains in text why an issue inside a frame cannot be shown on the page', async () => {
    await mount();
    await clickByName('Check page');
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Show on page: Headings skip levels"]',
    );
    expect(button?.disabled).toBe(true);
    const describedBy = button?.getAttribute('aria-describedby') ?? '';
    expect(describedBy).not.toBe('');
    expect(document.getElementById(describedBy)?.textContent).toContain(
      'the elements are inside an embedded frame',
    );
    // Issues that can be highlighted have no such note.
    const enabled = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Show on page: Image has no text description"]',
    );
    expect(enabled?.disabled).toBe(false);
    expect(enabled?.hasAttribute('aria-describedby')).toBe(false);
    expect(await violationsOf()).toEqual([]);
  });

  it('sends shadow DOM paths to the page when the button is pressed', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('browser', {
      runtime: {
        connect: () => ({ disconnect: () => undefined }),
        sendMessage: async (message: { type: string; targets?: unknown }) => {
          if (message.type === 'run-check') {
            return {
              ok: true,
              url: 'https://example.com/',
              items: [
                {
                  id: 'image-alt',
                  help: 'h',
                  impact: 'critical',
                  nodeCount: 1,
                  targets: [['#host', 'img']],
                },
              ],
              review: [],
              aaa: [],
            };
          }
          if (message.type === 'highlight') {
            sent.push(message.targets);
            return { ok: true, found: 1 };
          }
          return { ok: true, found: 0 };
        },
      },
      storage: { local: { get: async () => ({}), set: async () => undefined } },
    });
    await mount();
    await clickByName('Check page');
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Show on page: Image has no text description"]',
    );
    expect(button?.disabled).toBe(false);
    await act(async () => {
      button?.click();
    });
    expect(sent).toEqual([[['#host', 'img']]]);
    expect(button?.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('messages after pressing Show on page', () => {
  async function pressShow(highlightResponse: object) {
    vi.stubGlobal('browser', {
      runtime: {
        connect: () => ({ disconnect: () => undefined }),
        sendMessage: async (message: { type: string }) => {
          if (message.type === 'run-check') return respond();
        if (message.type === 'get-last-result') return { ok: true, result: kept };
          if (message.type === 'highlight') return highlightResponse;
          return { ok: true, found: 0 };
        },
      },
      storage: { local: { get: async () => ({}), set: async () => undefined } },
    });
    await mount();
    await clickByName('Check page');
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Show on page: Image has no text description"]',
    );
    await act(async () => {
      button?.click();
    });
  }

  it('says when the nearest visible parent was outlined', async () => {
    await pressShow({ ok: true, found: 1, nearest: 1, notVisible: 0 });
    expect(container.textContent).toContain(
      'Highlighted elements: 1. Some have no visible area, so their nearest visible parent is outlined.',
    );
    expect(await violationsOf()).toEqual([]);
  });

  it('says when the element has no visible area', async () => {
    await pressShow({ ok: true, found: 0, nearest: 0, notVisible: 1 });
    expect(container.textContent).toContain(
      'Cannot be outlined: the element has no visible area on the page (it is empty, hidden or in the page head).',
    );
    expect(container.textContent).not.toContain('Element not found');
    expect(await violationsOf()).toEqual([]);
  });

  it('keeps the plain messages when nothing special happened', async () => {
    await pressShow({ ok: true, found: 2 });
    expect(container.textContent).toContain('Highlighted elements: 2.');
    expect(container.textContent).not.toContain('nearest visible parent');
  });
});

describe('the result kept from an earlier opening', () => {
  const CHECKED_AT = new Date(2026, 10, 1, 14, 5).getTime();
  const KEPT: StoredCheck = {
    url: 'https://example.com/kept',
    checkedAt: CHECKED_AT,
    items: ITEMS,
    review: REVIEW,
    aaa: [],
  };

  it('is shown when the popup opens, with the time of the check and how to check again', async () => {
    kept = KEPT;
    await mount();
    expect(container.textContent).toContain('Issues found: 6 (5 kinds).');
    expect(container.textContent).toContain('Needs manual review: 4 (3 kinds).');
    expect(container.querySelectorAll('li').length).toBeGreaterThan(0);
    const status = container.querySelector('[role="status"]')?.textContent ?? '';
    expect(status).toMatch(/Showing the result of the check at .*05/);
    expect(status).toContain('Press “Check page” to check again.');
    // The button keeps its name.
    expect([...container.querySelectorAll('button')].some((b) => b.textContent === 'Check page')).toBe(true);
    expect(await violationsOf()).toEqual([]);
  });

  it('shows nothing when there is no kept result, and no note', async () => {
    await mount();
    expect(container.querySelectorAll('li').length).toBe(0);
    expect(container.textContent).not.toContain('Showing the result');
  });

  it('is replaced by a new check, and the note goes away', async () => {
    kept = KEPT;
    respond = async () => ({ ok: true, url: 'https://example.com/new', items: [ITEMS[0] as ViolationItem], review: [], aaa: [] });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Issues found: 2 (1 kind).');
    expect(container.textContent).not.toContain('Showing the result');
  });

  it('uses the time of the check in the copied report, not the time of opening', async () => {
    kept = KEPT;
    const written: string[] = [];
    vi.stubGlobal('navigator', { clipboard: { writeText: async (text: string) => void written.push(text) } });
    await mount();
    await clickByName('Copy report');
    expect(written).toHaveLength(1);
    expect(written[0]).toContain('2026-11-01');
    expect(written[0]).toContain('https://example.com/kept');
  });

  it('stays empty when the service worker does not answer', async () => {
    vi.stubGlobal('browser', {
      runtime: {
        connect: () => ({ disconnect: () => undefined }),
        sendMessage: async () => Promise.reject(new Error('no receiver')),
      },
      storage: { local: { get: async () => ({}), set: async () => undefined } },
    });
    await mount();
    expect(container.textContent).toContain('Check page');
    expect(container.querySelectorAll('li').length).toBe(0);
  });
});

describe('the comparison with the previous check of the same page', () => {
  const PREVIOUS_AT = new Date(2026, 11, 1, 14, 5).getTime();
  const previous = {
    checkedAt: PREVIOUS_AT,
    items: [
      { id: 'image-alt', help: 'h', impact: 'critical' as const, nodeCount: 5, targets: ['img'] },
      { id: 'link-name', help: 'h', impact: 'serious' as const, nodeCount: 2, targets: ['a'] },
    ],
    review: [{ id: 'video-caption', help: 'h', impact: 'unknown' as const, nodeCount: 1, targets: ['video'] }],
    aaa: [{ id: 'color-contrast-enhanced', help: 'h', impact: 'minor' as const, nodeCount: 3, targets: ['p'] }],
  };
  const current = { items: ITEMS, review: [], aaa: [] };
  const comparison = compareChecks(previous, current);

  beforeEach(() => {
    respond = async () => ({ ok: true, url: 'https://example.com/', ...current, comparison });
  });

  it('says what changed, marks new problems, shows the old count, and lists what was fixed', async () => {
    store = { showAaa: false };
    await mount();
    await clickByName('Check page');
    const status = container.querySelector('[role="status"]')?.textContent ?? '';
    expect(status).toMatch(/Since the check at .*05.*, issues: 1 fixed, 4 new, 1 still there\./);
    const titles = [...container.querySelectorAll('.violations h4')].map((h) => h.textContent);
    expect(titles).toContain(`New${describeRule('label', 'h').title}`);
    expect(titles).toContain(describeRule('image-alt', 'h').title);
    expect(container.querySelectorAll('.new-mark')).toHaveLength(4);
    expect(container.textContent).toContain('Elements: 2 (was 5).');
    expect(container.querySelector('#fixed-heading')?.textContent).toBe(
      'Fixed since the previous check: 2',
    );
    const fixed = container.querySelector('#fixed-heading')?.closest('section')?.textContent ?? '';
    expect(fixed).toContain(describeRule('link-name', 'h').title);
    expect(fixed).toContain('Was a serious issue, 2 elements.');
    expect(fixed).toContain('Was in “Needs manual review”, 1 element.');
    expect(fixed).not.toContain('AAA');
    expect(await violationsOf()).toEqual([]);
  });

  it('lists fixed AAA recommendations when the AAA block is shown, as it is by default', async () => {
    await mount();
    await clickByName('Check page');
    expect(container.querySelector('#fixed-heading')?.textContent).toBe(
      'Fixed since the previous check: 3',
    );
    expect(container.textContent).toContain('Was an AAA recommendation, 3 elements.');
  });

  it('applies the role filter to the list of what was fixed', async () => {
    await mount();
    await clickByName('Check page');
    const role = describeRule('link-name', 'h').role;
    await act(async () => {
      container.querySelector<HTMLInputElement>(`input[value="${role}"]`)?.click();
    });
    const fixed = container.querySelector('#fixed-heading')?.closest('section')?.textContent ?? '';
    expect(fixed).toContain(describeRule('link-name', 'h').title);
    for (const id of ['video-caption']) {
      if (describeRule(id, 'h').role !== role) expect(fixed).not.toContain(describeRule(id, 'h').title);
    }
  });

  it('shows the fixed list also when the new check finds nothing', async () => {
    respond = async () => ({
      ok: true,
      url: 'https://example.com/',
      items: [],
      review: [],
      aaa: [],
      comparison: compareChecks(previous, { items: [], review: [], aaa: [] }),
    });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('No issues found.');
    expect(container.textContent).toMatch(/issues: 2 fixed, 0 new, 0 still there\./);
    expect(container.querySelector('#fixed-heading')?.textContent).toBe(
      'Fixed since the previous check: 4',
    );
    expect(await violationsOf()).toEqual([]);
  });

  it('comes back with the kept result when the popup opens again', async () => {
    kept = {
      url: 'https://example.com/',
      checkedAt: PREVIOUS_AT + 60_000,
      ...current,
      comparison,
    };
    await mount();
    expect(container.textContent).toMatch(/issues: 1 fixed, 4 new, 1 still there\./);
    expect(container.querySelector('#fixed-heading')).not.toBeNull();
  });

  it('puts the comparison into the copied report', async () => {
    store = { showAaa: false };
    const written: string[] = [];
    vi.stubGlobal('navigator', { clipboard: { writeText: async (text: string) => void written.push(text) } });
    await mount();
    await clickByName('Check page');
    await clickByName('Copy report');
    expect(written[0]).toMatch(/Since the check at .*05.*, issues: 1 fixed, 4 new, 1 still there\./);
    expect(written[0]).toContain('## Fixed since the previous check');
    expect(written[0]).toContain(`${describeRule('label', 'h').title} (new).`);
    expect(written[0]).not.toContain('AAA recommendation:');
  });

  it('shows no line, marks or fixed list without a previous check', async () => {
    respond = async () => ({ ok: true, url: 'https://example.com/', ...current });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).not.toContain('Since the check at');
    expect(container.querySelectorAll('.new-mark')).toHaveLength(0);
    expect(container.querySelector('#fixed-heading')).toBeNull();
  });
});

describe('the note about watching for lost focus (TASK-38)', () => {
  const SINCE = new Date(2026, 11, 17, 9, 30).getTime();
  const LOST: ViolationItem = { id: 'plain-focus-lost', help: 'h', impact: 'unknown', nodeCount: 2, targets: ['#list'] };

  it('says since when focus is watched and what to do, when no loss was seen', async () => {
    respond = async () => ({ ok: true, url: 'https://example.com/', items: [], review: [], aaa: [], focusWatchSince: SINCE });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toMatch(/Lost focus is watched on this page since .*30.*, and none was seen\./);
    expect(container.textContent).toContain('Delete or close something on the page, then check again.');
    expect(await violationsOf()).toEqual([]);
  });

  it('gives no note but a review item when focus was lost', async () => {
    respond = async () => ({ ok: true, url: 'https://example.com/', items: [], review: [LOST], aaa: [], focusWatchSince: SINCE });
    await mount();
    await clickByName('Check page');
    expect(container.textContent).not.toContain('Lost focus is watched');
    expect(container.textContent).toContain(describeRule('plain-focus-lost', 'h').title);
    expect(container.textContent).toContain('Needs manual review: 2 (1 kind).');
    expect(await violationsOf()).toEqual([]);
  });

  it('comes back with the kept result', async () => {
    kept = { url: 'https://example.com/', checkedAt: SINCE, items: [], review: [], aaa: [], focusWatchSince: SINCE };
    await mount();
    expect(container.textContent).toContain('Lost focus is watched on this page since');
  });

  it('is not shown without a watch', async () => {
    await mount();
    await clickByName('Check page');
    expect(container.textContent).not.toContain('Lost focus is watched');
  });
});

describe('the manual checklist (TASK-45)', () => {
  /** Stands in for storage.session, which keeps the ticks per tab. */
  let session: Record<string, unknown> = {};

  /** The popup's browser, plus the open tab and storage.session that the checklist uses. */
  function stubWithSession(tabId: number) {
    const base = (globalThis as unknown as { browser: Record<string, unknown> }).browser;
    const local = (base.storage as { local: unknown }).local;
    vi.stubGlobal('browser', {
      ...base,
      tabs: { query: async () => [{ id: tabId }] },
      storage: {
        local,
        session: {
          get: async (key: string) => (key in session ? { [key]: session[key] } : {}),
          set: async (items: Record<string, unknown>) => {
            Object.assign(session, items);
          },
          remove: async (key: string) => {
            delete session[key];
          },
        },
      },
    });
  }

  function checkbox(title: string): HTMLInputElement {
    const label = [...container.querySelectorAll('label')].find((candidate) => candidate.textContent === title);
    const input = label ? document.getElementById(label.htmlFor) : null;
    expect(input, title).toBeInstanceOf(HTMLInputElement);
    return input as HTMLInputElement;
  }

  async function tick(title: string) {
    await act(async () => {
      checkbox(title).click();
    });
  }

  beforeEach(() => {
    session = {};
  });

  it('is not there before a check', async () => {
    await mount();
    expect(container.textContent).not.toContain('Check by hand');
  });

  it('is hidden after a check until opened, and is clean for axe both ways', async () => {
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Check by hand: 0 of 10 done');
    expect(container.querySelector('.checklist-items')).toBeNull();
    const toggle = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Show the checklist');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(await violationsOf()).toEqual([]);

    toggle?.focus();
    await clickByName('Show the checklist');
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    expect(toggle?.textContent).toBe('Hide the checklist');
    expect(document.activeElement).toBe(toggle);
    expect(container.querySelectorAll('.checklist-items input[type="checkbox"]').length).toBe(10);
    // Contrast themes are not the subject of any success criterion, and the item says so.
    expect(container.textContent).toContain('Role: Design. No WCAG criterion.');
    expect(await violationsOf()).toEqual([]);
  });

  it('links each box to its label and its explanation', async () => {
    await mount();
    await clickByName('Check page');
    await clickByName('Show the checklist');
    const box = checkbox('Nothing traps the keyboard');
    const how = document.getElementById(box.getAttribute('aria-describedby') ?? '');
    expect(how?.textContent).toContain('leave them again with Tab or Escape');
  });

  it('counts the ticks and keeps them for the tab in storage.session', async () => {
    stubWithSession(7);
    await mount();
    await clickByName('Check page');
    await clickByName('Show the checklist');
    await tick('The page works when zoomed in');
    await tick('Everything works with the keyboard alone');
    expect(container.textContent).toContain('Check by hand: 2 of 10 done');
    expect(session['checklist:7']).toEqual({ url: 'https://example.com/', done: ['keyboard', 'zoom'] });

    await tick('The page works when zoomed in');
    expect(container.textContent).toContain('Check by hand: 1 of 10 done');
    expect(session['checklist:7']).toEqual({ url: 'https://example.com/', done: ['keyboard'] });
  });

  it('shows the kept ticks again when the popup opens on the same page', async () => {
    session['checklist:7'] = { url: 'https://example.com/#top', done: ['media'] };
    kept = { url: 'https://example.com/', checkedAt: Date.now(), items: [], review: [], aaa: [] };
    stubWithSession(7);
    await mount();
    expect(container.textContent).toContain('Check by hand: 1 of 10 done');
    await clickByName('Show the checklist');
    expect(checkbox('Video has captions and audio has a text version').checked).toBe(true);
  });

  it('starts empty on another page of the tab, and in another tab', async () => {
    session['checklist:7'] = { url: 'https://example.com/other', done: ['media'] };
    session['checklist:8'] = { url: 'https://example.com/', done: ['zoom'] };
    stubWithSession(7);
    await mount();
    await clickByName('Check page');
    expect(container.textContent).toContain('Check by hand: 0 of 10 done');
  });

  it('still ticks without storage', async () => {
    await mount();
    await clickByName('Check page');
    await clickByName('Show the checklist');
    await tick('Forms say what to enter and what went wrong');
    expect(container.textContent).toContain('Check by hand: 1 of 10 done');
  });
});

describe('saving the result as CSV and JSON (TASK-43)', () => {
  /** What the popup handed to the browser: the file name and the file. */
  let saved: { name: string; blob: Blob }[];
  let blobs: Map<string, Blob>;

  beforeEach(() => {
    saved = [];
    blobs = new Map();
    vi.stubGlobal('URL', Object.assign(class extends URL {}, {
      createObjectURL: (blob: Blob) => {
        const url = `blob:test/${blobs.size}`;
        blobs.set(url, blob);
        return url;
      },
      revokeObjectURL: () => undefined,
    }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      const blob = blobs.get(this.href);
      if (blob && this.isConnected) saved.push({ name: this.download, blob });
    });
    respond = async () => ({
      ok: true,
      url: 'https://example.com/shop?token=secret',
      items: ITEMS,
      review: REVIEW,
      aaa: AAA_ITEMS,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** The popup clears the message and lets the page show that before it saves. */
  async function save(name: 'Save as CSV' | 'Save as JSON') {
    await clickByName(name);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('offers both buttons next to “Copy report”, and the popup stays free of axe violations', async () => {
    await mount();
    await clickByName('Check page');
    const actions = [...container.querySelectorAll('button')].map((button) => button.textContent);
    expect(actions).toEqual(expect.arrayContaining(['Copy report', 'Save as CSV', 'Save as JSON']));
    expect(await violationsOf()).toEqual([]);
  });

  it('saves a CSV file named after the host and the date, and announces it', async () => {
    await mount();
    await clickByName('Check page');
    await save('Save as CSV');
    expect(saved).toHaveLength(1);
    const [file] = saved;
    expect(file?.name).toMatch(/^plain-a11y-example\.com-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file?.blob.type).toBe('text/csv;charset=utf-8');
    const text = await file?.blob.text();
    expect(text).toContain('List,Severity,Role,Title,Rule');
    expect(text).toContain('https://example.com/shop');
    expect(text).not.toContain('secret');
    expect(text).toContain('AAA recommendation');
    const status = container.querySelector('[role="status"]')?.textContent ?? '';
    expect(status).toContain(`CSV file passed to the browser to save: ${file?.name}.`);
  });

  it('saves a JSON file with the version, and leaves AAA out when the AAA block is hidden', async () => {
    store = { showAaa: false };
    await mount();
    await clickByName('Check page');
    await save('Save as JSON');
    const [file] = saved;
    expect(file?.name).toMatch(/^plain-a11y-example\.com-\d{4}-\d{2}-\d{2}\.json$/);
    expect(file?.blob.type).toBe('application/json');
    const data = JSON.parse((await file?.blob.text()) ?? '') as Record<string, unknown>;
    expect(data.version).toBe(1);
    expect(data.page).toBe('https://example.com/shop');
    expect(data.aaaIncluded).toBe(false);
    expect(data.aaa).toEqual([]);
    expect((data.issues as unknown[]).length).toBe(ITEMS.length);
    expect((data.review as unknown[]).length).toBe(REVIEW.length);
    expect(container.querySelector('[role="status"]')?.textContent).toContain('JSON file passed to the browser to save');
  });

  it('says so when the file cannot be made', async () => {
    vi.stubGlobal('URL', Object.assign(class extends URL {}, {
      createObjectURL: () => {
        throw new Error('no blobs here');
      },
      revokeObjectURL: () => undefined,
    }));
    await mount();
    await clickByName('Check page');
    await save('Save as JSON');
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Could not save the JSON file.');
  });
});

describe('copying one finding as a ticket (TASK-44)', () => {
  let written: string[];

  beforeEach(() => {
    written = [];
    vi.stubGlobal('navigator', { clipboard: { writeText: async (text: string) => void written.push(text) } });
    respond = async () => ({
      ok: true,
      url: 'https://example.com/shop?token=secret',
      items: ITEMS,
      review: REVIEW,
      aaa: AAA_ITEMS,
    });
  });

  function ticketButtons(): HTMLButtonElement[] {
    return [...container.querySelectorAll('button')].filter((button) => button.textContent === 'Copy as ticket');
  }

  it('gives every finding in the three lists a button named after it, and the popup stays free of axe violations', async () => {
    await mount();
    await clickByName('Check page');
    const buttons = ticketButtons();
    expect(buttons).toHaveLength(ITEMS.length + REVIEW.length + AAA_ITEMS.length);
    for (const button of buttons) {
      const title = button.closest('li')?.querySelector('h4')?.textContent ?? '';
      expect(button.getAttribute('aria-label')).toBe(`Copy as ticket: ${title}`);
      expect(button.disabled).toBe(false);
      expect(button.getAttribute('type')).toBe('button');
    }
    // The fixed list has no ticket buttons: those problems are gone.
    expect(await violationsOf()).toEqual([]);
  });

  it('copies only that finding, with the page address without the query, and announces it', async () => {
    await mount();
    await clickByName('Check page');
    const label = describeRule('label', 'h').title;
    const button = ticketButtons().find((candidate) => candidate.getAttribute('aria-label') === `Copy as ticket: ${label}`);
    await act(async () => button?.click());
    expect(written).toHaveLength(1);
    expect(written[0]?.startsWith(`# ${label}\n`)).toBe(true);
    expect(written[0]).toContain('- Page: https://example.com/shop\n');
    expect(written[0]).toContain('- Found as: Critical issue\n');
    expect(written[0]).toContain('- `input`');
    expect(written[0]).not.toContain('secret');
    expect(written[0]).not.toContain(describeRule('image-alt', 'h').title);
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Ticket copied to the clipboard.');
  });

  it('names the list of a review and an AAA finding', async () => {
    await mount();
    await clickByName('Check page');
    const inSection = (heading: string) =>
      [...container.querySelectorAll('section')]
        .find((section) => section.querySelector('h2')?.id === heading)
        ?.querySelector<HTMLButtonElement>('button[aria-label^="Copy as ticket"]');
    await act(async () => inSection('review-heading')?.click());
    await act(async () => inSection('aaa-heading')?.click());
    expect(written[0]).toContain('- Found as: Needs manual review\n');
    expect(written[1]).toContain('- Found as: AAA recommendation (optional)\n');
  });

  it('says so when the clipboard refuses', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => Promise.reject(new Error('denied')) } });
    await mount();
    await clickByName('Check page');
    await act(async () => ticketButtons()[0]?.click());
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Could not copy the ticket.');
  });
});

describe('“Learn more” links to the rules on the website (TASK-48)', () => {
  beforeEach(() => {
    respond = async () => ({ ok: true, url: 'https://example.com/', items: ITEMS, review: REVIEW, aaa: AAA_ITEMS });
  });

  const links = () => [...container.querySelectorAll<HTMLAnchorElement>('a.learn-more')];

  it('gives every finding of the dictionary, in the three lists, a link that opens its rule in a new tab', async () => {
    await mount();
    expect(container.querySelectorAll('a')).toHaveLength(0);
    await clickByName('Check page');
    const known = [...ITEMS, ...REVIEW, ...AAA_ITEMS].filter((item) => item.id !== 'brand-new-rule');
    expect(links().map((link) => link.getAttribute('href')).sort()).toEqual(
      known.map((item) => `https://a11y-ext.bereg.dev/rules#${item.id}`).sort(),
    );
    for (const link of links()) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      const title = link.closest('li')?.querySelector('h4')?.textContent ?? '';
      expect(link.getAttribute('aria-label')).toBe(`Learn more: ${title} (opens in a new tab)`);
      expect(link.textContent).toMatch(/^Learn more /);
    }
    expect(await violationsOf()).toEqual([]);
  });

  it('gives no link for a rule that is not in the dictionary, because the website does not have it', async () => {
    await mount();
    await clickByName('Check page');
    const unknown = [...container.querySelectorAll('li')].find((item) => item.textContent?.includes('brand-new-rule'));
    expect(unknown).toBeDefined();
    expect(unknown?.querySelector('a')).toBeNull();
    expect(rulePageUrl('brand-new-rule')).toBeNull();
  });
});
