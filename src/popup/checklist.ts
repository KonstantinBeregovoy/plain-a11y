import type { Role } from '../dictionary/dictionary';
import { samePage } from '../report/compare';

/** One thing a person checks by hand on the page (TASK-45). */
export interface ChecklistItem {
  id: string;
  title: string;
  /** How to check it, in plain words. */
  how: string;
  role: Role;
  /** The WCAG success criteria it is about, for people who want the reference; null when there is none. */
  wcag: string | null;
}

/**
 * What an automatic check cannot judge: whether the page works with the keyboard as a whole,
 * and whether texts mean the right thing. The order is the order of a walk through the page.
 */
export const CHECKLIST: readonly ChecklistItem[] = [
  {
    id: 'keyboard',
    title: 'Everything works with the keyboard alone',
    how: 'Put the mouse away. Press Tab to move through the page, and Enter or Space to use links, buttons, menus and fields. Each of them should be reachable and work.',
    role: 'code',
    wcag: '2.1.1',
  },
  {
    id: 'focus-order',
    title: 'Keyboard focus moves in reading order and stays visible',
    how: 'While you press Tab, focus should go through the page in the order you read it, and you should always see where it is.',
    role: 'code',
    wcag: '2.4.3, 2.4.7',
  },
  {
    id: 'keyboard-trap',
    title: 'Nothing traps the keyboard',
    how: 'Open menus, dialogs and embedded players with the keyboard, then leave them again with Tab or Escape.',
    role: 'code',
    wcag: '2.1.2',
  },
  {
    id: 'focus-covered',
    title: 'Sticky parts do not cover the focused element',
    how: 'Sticky headers, cookie banners and chat buttons should not hide the element that has focus.',
    role: 'design',
    wcag: '2.4.11',
  },
  {
    id: 'alt-meaning',
    title: 'Image descriptions say what the image means here',
    how: 'The automatic check sees that a description exists, not whether it fits. Read each one: does it give the same information as the image in this place? A purely decorative image should have an empty description.',
    role: 'content',
    wcag: '1.1.1',
  },
  {
    id: 'headings-links',
    title: 'Headings and link texts make sense on their own',
    how: 'Read only the headings, then only the link texts. Each one should say what follows or where it leads.',
    role: 'content',
    wcag: '2.4.4, 2.4.6',
  },
  {
    id: 'form-errors',
    title: 'Forms say what to enter and what went wrong',
    how: 'Fill in a form with mistakes and send it. Each error should say in words what is wrong and how to fix it, next to its field, not only by color.',
    role: 'content',
    wcag: '3.3.1, 3.3.2, 3.3.3',
  },
  {
    id: 'zoom',
    title: 'The page works when zoomed in',
    how: 'Zoom the page to 200%, then make the window narrow, about 320 pixels. Nothing should be cut off, and you should not need to scroll sideways to read.',
    role: 'design',
    wcag: '1.4.4, 1.4.10',
  },
  {
    id: 'media',
    title: 'Video has captions and audio has a text version',
    how: 'Turn on the captions of each video and check that they match what is said. Audio alone needs a text version.',
    role: 'content',
    wcag: '1.2.1, 1.2.2',
  },
  {
    id: 'forced-colors',
    title: 'Nothing important disappears in a contrast theme',
    how: 'In Chrome DevTools open the Rendering tab and set “Emulate CSS media feature forced-colors” to “forced-colors: active”. You should still see keyboard focus, the selected tab, whether each switch is on or off, and the icons.',
    role: 'design',
    // Contrast themes of the system are not the subject of any success criterion.
    wcag: null,
  },
];

/** The part of `storage.session` the checklist needs, so it can be tested without a browser. */
export interface ChecklistStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/** One record per tab: the ticks of the page the tab showed when they were made. */
export function checklistKey(tabId: number): string {
  return `checklist:${tabId}`;
}

interface StoredChecklist {
  url: string;
  done: string[];
}

function isStoredChecklist(value: unknown): value is StoredChecklist {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.url === 'string' &&
    Array.isArray(candidate.done) &&
    candidate.done.every((id) => typeof id === 'string')
  );
}

const KNOWN_IDS = new Set(CHECKLIST.map((item) => item.id));

/**
 * The ticked items for the page of a tab. Ticks made on another page of the tab, a damaged
 * record and ids that are no longer in the list give nothing.
 */
export async function loadChecklist(tabId: number, url: string, store: ChecklistStore): Promise<string[]> {
  const value = await store.get(checklistKey(tabId));
  if (!isStoredChecklist(value) || !samePage(value.url, url)) return [];
  return value.done.filter((id) => KNOWN_IDS.has(id));
}

/** Keeps the ticks of the page; they replace what the tab had for another page. */
export async function saveChecklist(
  tabId: number,
  url: string,
  done: readonly string[],
  store: ChecklistStore,
): Promise<void> {
  const stored: StoredChecklist = { url, done: done.filter((id) => KNOWN_IDS.has(id)) };
  await store.set(checklistKey(tabId), stored);
}

export async function forgetChecklist(tabId: number, store: ChecklistStore): Promise<void> {
  await store.remove(checklistKey(tabId));
}
