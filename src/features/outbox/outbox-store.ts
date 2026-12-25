import { create } from 'zustand';

import { addMyContent, syncPost } from '@/features/timeline/sync-post';
import { holdAppUpdate } from '@/lib/app-update';
import { queryClient } from '@/lib/query-client';
import { queryKeys } from '@/utils/query-keys';

import { type OutboxItem, outboxDb } from './outbox-db';
import { sendItem } from './send-item';

const FIRST_RETRY_MS = 5_000;
const MAX_RETRY_MS = 5 * 60_000;

interface OutboxState {
  items: OutboxItem[];
  sendingId: string | null;
  /** Loads memories left over from an earlier session and sends them. */
  open: (teamId: string) => Promise<void>;
  add: (items: Omit<OutboxItem, 'queued_at' | 'status'>[]) => Promise<void>;
  retry: (id: string) => Promise<void>;
  discard: (id: string) => Promise<void>;
  flush: () => Promise<void>;
}

let retryDelay = FIRST_RETRY_MS;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

// Storage can be unavailable (private mode); sending still works without it.
const ignoreStorageError = (err: unknown) =>
  console.warn('Outbox storage unavailable:', err);

export const useOutboxStore = create<OutboxState>()((set, get) => {
  const removeItem = async (id: string) => {
    set(({ items }) => ({ items: items.filter((i) => i.id !== id) }));
    await outboxDb.remove(id).catch(ignoreStorageError);
  };

  const setStatus = async (id: string, status: OutboxItem['status']) => {
    const item = get().items.find((i) => i.id === id);
    if (!item) return;
    const next = { ...item, status };
    set(({ items }) => ({ items: items.map((i) => (i.id === id ? next : i)) }));
    await outboxDb.save(next).catch(ignoreStorageError);
  };

  return {
    items: [],
    sendingId: null,

    open: async (teamId) => {
      const stored = await outboxDb.load(teamId).catch((err) => {
        ignoreStorageError(err);
        return [];
      });
      set(({ items }) => {
        const current = items.filter((i) => i.team_id === teamId);
        const known = new Set(current.map((i) => i.id));
        return {
          items: [...stored.filter((i) => !known.has(i.id)), ...current],
        };
      });
      await get().flush();
    },

    add: async (newItems) => {
      const now = Date.now();
      const items = newItems.map(
        (item, index): OutboxItem => ({
          ...item,
          queued_at: now + index,
          status: 'pending',
        }),
      );
      set((state) => ({ items: [...state.items, ...items] }));
      await Promise.all(items.map(outboxDb.save)).catch(ignoreStorageError);
      void get().flush();
    },

    retry: async (id) => {
      await setStatus(id, 'pending');
      await get().flush();
    },

    discard: async (id) => {
      if (get().sendingId !== id) await removeItem(id);
    },

    flush: async () => {
      if (get().sendingId || !navigator.onLine) return;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;

      const release = holdAppUpdate();
      try {
        for (;;) {
          const item = get().items.find((i) => i.status === 'pending');
          if (!item) break;

          set({ sendingId: item.id });
          const result = await sendItem(item);

          if (result === 'retry') {
            retryTimer = setTimeout(() => void get().flush(), retryDelay);
            retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
            break;
          }
          retryDelay = FIRST_RETRY_MS;

          if (result === 'rejected') {
            await setStatus(item.id, 'failed');
            continue;
          }
          addMyContent(queryClient, [item.id]);
          await syncPost(queryClient, item.team_id, item.id).catch((err) =>
            console.error('Sent, but could not refresh the timeline:', err),
          );
          await removeItem(item.id);
          void queryClient.invalidateQueries({
            queryKey: queryKeys.teamStats(item.team_id),
          });
        }
      } finally {
        set({ sendingId: null });
        release();
      }
    },
  };
});
