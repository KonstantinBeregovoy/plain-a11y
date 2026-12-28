import { describe, expect, it } from 'vitest';
import {
  CHECKLIST,
  checklistKey,
  forgetChecklist,
  loadChecklist,
  saveChecklist,
  type ChecklistStore,
} from '../src/popup/checklist';

function memoryStore(): ChecklistStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async (key) => data.get(key),
    set: async (key, value) => {
      data.set(key, value);
    },
    remove: async (key) => {
      data.delete(key);
    },
  };
}

describe('the manual checklist items', () => {
  it('have unique ids and filled texts', () => {
    const ids = CHECKLIST.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of CHECKLIST) {
      expect(item.title.trim()).not.toBe('');
      expect(item.how.trim()).not.toBe('');
      if (item.wcag !== null) expect(item.wcag).toMatch(/^\d\.\d\.\d+(, \d\.\d\.\d+)*$/);
    }
  });

  it('name no criterion only for contrast themes, which no criterion is about (TASK-49)', () => {
    expect(CHECKLIST.filter((item) => item.wcag === null).map((item) => item.id)).toEqual(['forced-colors']);
  });
});

describe('keeping the ticks of the manual checklist', () => {
  it('keeps one record per tab', async () => {
    const store = memoryStore();
    await saveChecklist(3, 'https://example.com/a', ['zoom'], store);
    expect(checklistKey(3)).toBe('checklist:3');
    expect(store.data.get('checklist:3')).toEqual({ url: 'https://example.com/a', done: ['zoom'] });
    expect(await loadChecklist(3, 'https://example.com/a', store)).toEqual(['zoom']);
    expect(await loadChecklist(4, 'https://example.com/a', store)).toEqual([]);
  });

  it('gives the ticks back for the same page, also with another fragment', async () => {
    const store = memoryStore();
    await saveChecklist(3, 'https://example.com/a#one', ['media'], store);
    expect(await loadChecklist(3, 'https://example.com/a#two', store)).toEqual(['media']);
  });

  it('gives nothing for another page of the tab', async () => {
    const store = memoryStore();
    await saveChecklist(3, 'https://example.com/a', ['media'], store);
    expect(await loadChecklist(3, 'https://example.com/b', store)).toEqual([]);
    expect(await loadChecklist(3, 'https://example.com/a?page=2', store)).toEqual([]);
  });

  it('drops unknown ids and damaged records', async () => {
    const store = memoryStore();
    await saveChecklist(3, 'https://example.com/', ['zoom', 'gone'], store);
    expect(store.data.get('checklist:3')).toEqual({ url: 'https://example.com/', done: ['zoom'] });
    store.data.set('checklist:3', { url: 'https://example.com/', done: ['media', 'old-item'] });
    expect(await loadChecklist(3, 'https://example.com/', store)).toEqual(['media']);
    store.data.set('checklist:3', { url: 'https://example.com/', done: 'media' });
    expect(await loadChecklist(3, 'https://example.com/', store)).toEqual([]);
    store.data.set('checklist:3', null);
    expect(await loadChecklist(3, 'https://example.com/', store)).toEqual([]);
  });

  it('forgets the ticks of a closed tab', async () => {
    const store = memoryStore();
    await saveChecklist(3, 'https://example.com/', ['zoom'], store);
    await forgetChecklist(3, store);
    expect(store.data.has('checklist:3')).toBe(false);
  });
});
