import type { Post } from '@/services/posts.service';
import { storageService } from '@/services/storage.service';

export interface PostImageOptions {
  width?: number;
  quality?: number;
  useTransformation?: boolean;
}

/**
 * Signed URL for a post's photo, or `null` for text posts. Falls back to the
 * original photo when resizing is unavailable, and throws if that fails too.
 */
export async function getPostImageUrl(
  post: Pick<Post, 'image_path'>,
  options: PostImageOptions = {},
): Promise<string | null> {
  if (!post.image_path) return null;
  const { width = 640, quality = 90, useTransformation = true } = options;

  if (useTransformation) {
    try {
      return await storageService.getOptimizedUrl(
        post.image_path,
        width,
        quality,
      );
    } catch (error) {
      console.warn('Image resizing failed, using the original:', error);
    }
  }
  return storageService.getNonTransformedUrl(post.image_path);
}
