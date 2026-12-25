import { createStore, del, set, values } from 'idb-keyval';

import type { NewPost } from '@/services/posts.service';

/** A memory waiting to be sent. Kept on the device until the server has it. */
export interface OutboxItem extends Omit<NewPost, 'image_path'> {
  image: Blob | null;
  queued_at: number;
  status: 'pending' | 'failed';
}

let store: ReturnType<typeof createStore> | null = null;
const outboxStore = () =>
  (store ??= createStore('memory-trip-outbox', 'items'));

export const outboxDb = {
  async load(teamId: string): Promise<OutboxItem[]> {
    const items = await values<OutboxItem>(outboxStore());
    return items
      .filter((item) => item.team_id === teamId)
      .sort((a, b) => a.queued_at - b.queued_at);
  },
  save: (item: OutboxItem) => set(item.id, item, outboxStore()),
  remove: (id: string) => del(id, outboxStore()),
};
