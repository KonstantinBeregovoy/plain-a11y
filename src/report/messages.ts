import type { Comparison } from './compare';
import type { HighlightTarget, ViolationItem } from './violations';

/** The popup asks the service worker to check the active tab. */
export interface RunCheckRequest {
  type: 'run-check';
}

/** The popup asks the service worker for the result kept for the open tab. */
export interface GetLastResultRequest {
  type: 'get-last-result';
}

/** The service worker asks the content script to run axe-core. */
export interface RunAxeRequest {
  type: 'run-axe';
}

/** The service worker asks the content script whether it is already injected. */
export interface PingRequest {
  type: 'ping';
}

/** Outline elements on the page. A new highlight replaces the previous one. */
export interface HighlightRequest {
  type: 'highlight';
  targets: HighlightTarget[];
}

/** Remove the highlight. */
export interface ClearHighlightRequest {
  type: 'clear-highlight';
}

export interface PingResponse {
  ok: true;
}

export type CheckResponse =
  | {
      ok: true;
      url: string;
      items: ViolationItem[];
      review: ViolationItem[];
      aaa: ViolationItem[];
      /** When the page started to be watched for lost focus (TASK-37), in milliseconds since 1970. */
      focusWatchSince?: number;
      /** Set when the tab had a check of the same page before. */
      comparison?: Comparison;
    }
  | { ok: false; error: string };

/** What is kept for a tab after a check: the three lists, the page address and the time. */
export interface StoredCheck {
  url: string;
  /** Milliseconds since 1970 (`Date.now()`). */
  checkedAt: number;
  items: ViolationItem[];
  review: ViolationItem[];
  aaa: ViolationItem[];
  /** When the page started to be watched for lost focus (TASK-37), in milliseconds since 1970. */
  focusWatchSince?: number;
  /** The comparison with the previous check of the same page, when there was one. */
  comparison?: Comparison;
}

export type LastResultResponse =
  | { ok: true; result: StoredCheck | null }
  | { ok: false; error: string };

export type HighlightResponse =
  | {
      ok: true;
      found: number;
      /** Matches shown through their nearest visible ancestor. */
      nearest?: number;
      /** Matches that are not visible on the page at all. */
      notVisible?: number;
    }
  | { ok: false; error: string };

/** Name of the port the popup keeps open while it is visible. */
export const POPUP_PORT = 'popup';

export function hasType(message: unknown, type: string): boolean {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as { type?: unknown }).type === type
  );
}

export function isHighlightRequest(
  message: unknown,
): message is HighlightRequest {
  if (!hasType(message, 'highlight')) return false;
  const { targets } = message as { targets?: unknown };
  const isTarget = (item: unknown) =>
    typeof item === 'string' ||
    (Array.isArray(item) &&
      item.length > 0 &&
      item.every((part) => typeof part === 'string'));
  return Array.isArray(targets) && targets.every(isTarget);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
