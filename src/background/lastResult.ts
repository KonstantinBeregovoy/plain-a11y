import { compareChecks, isComparison, samePage, type Comparison } from '../report/compare';
import type { StoredCheck } from '../report/messages';

/** What the last-result store needs from the browser, so it can be tested without one. */
export interface SessionStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/**
 * True when a `tabs.onUpdated` change means the tab shows another page, so the kept result is stale.
 * Chrome reports a new page, a `pushState` and a change of the `#fragment` as status "loading".
 * Firefox reports the last two as a change of the address with status "complete" (measured in Firefox 160).
 */
export function startsNewPage(changeInfo: { status?: string; url?: string }): boolean {
  return changeInfo.status === 'loading' || changeInfo.url !== undefined;
}

/** One key per tab. */
export function resultKey(tabId: number): string {
  return `result:${tabId}`;
}

/**
 * The last check of a tab, kept to compare the next check with. Unlike the result
 * shown in the popup, it stays when the tab loads a page (a reload is how a fix is
 * usually seen) and is removed only when the tab is closed.
 */
export function previousKey(tabId: number): string {
  return `previous:${tabId}`;
}

function isStoredCheck(value: unknown): value is StoredCheck {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.url === 'string' &&
    typeof candidate.checkedAt === 'number' &&
    Array.isArray(candidate.items) &&
    Array.isArray(candidate.review) &&
    Array.isArray(candidate.aaa) &&
    (candidate.focusWatchSince === undefined || typeof candidate.focusWatchSince === 'number') &&
    (candidate.comparison === undefined || isComparison(candidate.comparison))
  );
}

export async function saveResult(
  tabId: number,
  result: StoredCheck,
  store: SessionStore,
): Promise<void> {
  await store.set(resultKey(tabId), result);
}

/** The result kept for the tab, or null when there is none or the stored value is damaged. */
export async function loadResult(
  tabId: number,
  store: SessionStore,
): Promise<StoredCheck | null> {
  const value = await store.get(resultKey(tabId));
  return isStoredCheck(value) ? value : null;
}

export async function forgetResult(tabId: number, store: SessionStore): Promise<void> {
  await store.remove(resultKey(tabId));
}

/** Keeps a check as the one the next check of the tab is compared with. */
export async function savePrevious(
  tabId: number,
  check: StoredCheck,
  store: SessionStore,
): Promise<void> {
  const { url, checkedAt, items, review, aaa } = check;
  await store.set(previousKey(tabId), { url, checkedAt, items, review, aaa });
}

export async function loadPrevious(
  tabId: number,
  store: SessionStore,
): Promise<StoredCheck | null> {
  const value = await store.get(previousKey(tabId));
  return isStoredCheck(value) ? value : null;
}

export async function forgetPrevious(tabId: number, store: SessionStore): Promise<void> {
  await store.remove(previousKey(tabId));
}

/** The comparison with the previous check, only when it was a check of the same page. */
export function compareWithPrevious(
  previous: StoredCheck | null,
  current: StoredCheck,
): Comparison | undefined {
  if (!previous || !samePage(previous.url, current.url)) return undefined;
  return compareChecks(previous, current);
}

/**
 * `storage.session` is kept in the memory of the browser and is emptied when the
 * browser closes. It is not readable from content scripts by default.
 */
export function browserSessionStore(): SessionStore {
  return {
    get: async (key) => (await browser.storage.session.get(key))[key],
    set: (key, value) => browser.storage.session.set({ [key]: value }),
    remove: (key) => browser.storage.session.remove(key),
  };
}
