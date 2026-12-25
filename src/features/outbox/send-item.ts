import { postsService } from '@/services/posts.service';
import { storageService } from '@/services/storage.service';

import type { OutboxItem } from './outbox-db';

export type SendResult = 'sent' | 'rejected' | 'retry';

// Permission, custom rule and constraint errors: retrying cannot help.
const FINAL_DB_CODES = ['42501', 'P0001', '23503', '23514'];
const RETRYABLE_HTTP = [408, 429];

export function isFinalError(error: any): boolean {
  if (FINAL_DB_CODES.includes(error?.code)) return true;
  const status = Number(error?.statusCode ?? error?.status);
  return status >= 400 && status < 500 && !RETRYABLE_HTTP.includes(status);
}

/** Every step can be repeated, so an interrupted send is simply run again. */
export async function sendItem(item: OutboxItem): Promise<SendResult> {
  const { image, queued_at: _queuedAt, status: _status, ...post } = item;
  try {
    const imagePath = image
      ? await storageService.uploadPostImage(item.team_id, item.id, image)
      : null;
    await postsService.createPost({ ...post, image_path: imagePath });
    return 'sent';
  } catch (error) {
    console.error('Failed to send memory:', error);
    if (!isFinalError(error)) return 'retry';
    // An earlier try may have succeeded without us seeing the reply.
    const saved = await postsService.getPost(item.id).catch(() => undefined);
    if (saved === undefined) return 'retry';
    return saved ? 'sent' : 'rejected';
  }
}
