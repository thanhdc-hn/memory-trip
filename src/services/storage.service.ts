import { supabase } from '@/lib/supabase';
import { createBatcher } from '@/utils/create-batcher';

const BUCKET = 'memory-images';
export const SIGNED_URL_TTL_S = 3600;

const signOriginal = createBatcher<string>(async (paths) => {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_S);
  if (error) throw error;
  return new Map(
    data.flatMap(({ path, signedUrl }) =>
      path && signedUrl ? [[path, signedUrl] as const] : [],
    ),
  );
});

// The service worker drops the changing token from its cache key, so sizes
// need their own marker to stay apart (see vite.config.ts).
const withVariant = (url: string, variant: string) => `${url}&v=${variant}`;

export const storageService = {
  /** Safe to retry: a photo that is already there counts as success. */
  async uploadPostImage(
    teamId: string,
    postId: string,
    image: Blob,
  ): Promise<string> {
    const filePath = `teams/${teamId}/${postId}.webp`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(filePath, image, { contentType: image.type || 'image/webp' });

    if (error && String((error as any).statusCode) !== '409') throw error;

    return filePath;
  },

  async removeImage(imagePath: string): Promise<void> {
    const { error } = await supabase.storage.from(BUCKET).remove([imagePath]);
    if (error) throw error;
  },

  async getOptimizedUrl(
    imagePath: string,
    width = 500,
    quality = 80,
  ): Promise<string> {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(imagePath, SIGNED_URL_TTL_S, {
        transform: {
          width,
          quality,
          resize: 'contain',
        },
      });
    if (error) throw error;
    return withVariant(data.signedUrl, `${width}x${quality}`);
  },

  async getNonTransformedUrl(imagePath: string): Promise<string> {
    return withVariant(await signOriginal(imagePath), 'original');
  },
};
