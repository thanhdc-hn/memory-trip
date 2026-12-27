import dayjs from 'dayjs';

import { type PostComment, commentsService } from '@/services/comments.service';
import { blobToBase64, fetchBlob } from '@/services/export.service';
import type { PublicTeam } from '@/services/public-team.service';
import { reactionsService } from '@/services/reactions.service';
import { storageService } from '@/services/storage.service';
import { type ZipProgress, fetchAllPosts } from '@/services/zip.service';
import { slugify } from '@/utils/slugify';

import {
  type BookPhoto,
  renderBookDay,
  renderBookEnd,
  renderBookEntry,
  renderBookStart,
} from './memory-book-html';

const MAX_PHOTO_SIZE = 1280;
const PHOTO_QUALITY = 0.82;
const FONT_URL = '/fonts/PatrickHand-Regular.ttf';

export interface MemoryBook {
  file: File;
  /** Photos that could not be downloaded. */
  missing: number;
}

/** JPEG, because Safari cannot encode WebP. */
async function shrinkPhoto(blob: Blob): Promise<BookPhoto> {
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(
      1,
      MAX_PHOTO_SIZE / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return {
      src: canvas.toDataURL('image/jpeg', PHOTO_QUALITY),
      width: canvas.width,
      height: canvas.height,
    };
  } catch (err) {
    console.error('Photo could not be resized, using the original:', err);
    return { src: await blobToBase64(blob) };
  }
}

async function loadPhoto(path: string): Promise<BookPhoto | null> {
  // The trip may be gone later, so a failed photo gets a second chance.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const url = await storageService.getNonTransformedUrl(path);
      return await shrinkPhoto(await fetchBlob(url));
    } catch (err) {
      console.error('Memory book photo failed:', path, err);
    }
  }
  return null;
}

const loadFont = () =>
  fetchBlob(FONT_URL)
    .then(blobToBase64)
    .catch(() => null);

/**
 * Builds the whole trip as one HTML file. Rejects when memories, hearts or
 * comments cannot be loaded; missing photos are only counted.
 */
export async function createMemoryBook(
  team: PublicTeam,
  onProgress?: (progress: ZipProgress) => void,
): Promise<MemoryBook | null> {
  const posts = await fetchAllPosts(team.id);
  if (posts.length === 0) return null;

  const [comments, engagement, font] = await Promise.all([
    commentsService.getTeamComments(team.id),
    Promise.all(posts.map(({ id }) => reactionsService.getEngagement(id))),
    loadFont(),
  ]);
  const commentsByPost = new Map<string, PostComment[]>();
  for (const comment of comments) {
    const list = commentsByPost.get(comment.post_id);
    if (list) list.push(comment);
    else commentsByPost.set(comment.post_id, [comment]);
  }
  const entries = posts.map((post, i) => ({
    post,
    hearts: engagement[i].heartCount,
    comments: commentsByPost.get(post.id) ?? [],
  }));

  const total = posts.filter((post) => post.image_path).length;
  let loaded = 0;
  let missing = 0;
  onProgress?.({ loaded, total });

  // Each part becomes a blob right away, so photos do not pile up as strings.
  const parts = [new Blob([renderBookStart(team, entries, font)])];
  let previousDay = '';
  for (const entry of entries) {
    const { image_path, taken_at } = entry.post;
    const day = dayjs(taken_at).format('YYYY-MM-DD');
    const heading = day === previousDay ? '' : renderBookDay(taken_at);
    previousDay = day;

    const photo = image_path ? await loadPhoto(image_path) : null;
    parts.push(new Blob([heading, renderBookEntry({ ...entry, photo })]));

    if (image_path) {
      if (!photo) missing += 1;
      loaded += 1;
      onProgress?.({ loaded, total });
    }
  }
  parts.push(new Blob([renderBookEnd()]));

  const slug = slugify(team.name, '_') || 'memory';
  const file = new File(parts, `${slug}_memory_book.html`, {
    type: 'text/html',
  });
  return { file, missing };
}
