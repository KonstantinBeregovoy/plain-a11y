import { useEffect, useRef, useState } from 'react';
import { browserSessionStore } from '../background/lastResult';
import { CHECKLIST, loadChecklist, saveChecklist } from './checklist';

/**
 * The ticks of the manual checklist for the checked page of the open tab (TASK-45). They are
 * kept in `storage.session`, so they stay while the popup is closed and opened again, and are
 * gone when the tab is closed or the browser quits. Without storage the ticks still work while
 * the popup is open.
 */
export function useChecklist(url: string | undefined) {
  const [done, setDone] = useState<readonly string[]>([]);
  const [shown, setShown] = useState(false);
  const tabId = useRef<number | undefined>(undefined);
  // A tick made before the saved ticks arrive wins over them.
  const touched = useRef(false);

  useEffect(() => {
    setDone([]);
    touched.current = false;
    if (url === undefined) return undefined;
    let active = true;
    void (async () => {
      try {
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (!active || tab?.id === undefined) return;
        tabId.current = tab.id;
        const saved = await loadChecklist(tab.id, url, browserSessionStore());
        if (active && !touched.current) setDone(saved);
      } catch {
        // No tab or no storage: the list starts empty and is not kept.
      }
    })();
    return () => {
      active = false;
    };
  }, [url]);

  function toggle(id: string, checked: boolean) {
    touched.current = true;
    const next = CHECKLIST.map((item) => item.id).filter((itemId) =>
      itemId === id ? checked : done.includes(itemId),
    );
    setDone(next);
    if (tabId.current !== undefined && url !== undefined) {
      saveChecklist(tabId.current, url, next, browserSessionStore()).catch(() => {
        // Saving failed: the ticks are simply not kept after the popup closes.
      });
    }
  }

  return { done, toggle, shown, setShown };
}
