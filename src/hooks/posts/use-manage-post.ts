import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useTranslation } from 'react-i18next';

import { dropPost, putPost } from '@/features/timeline/sync-post';
import { useToast } from '@/hooks/use-toast';
import {
  type Post,
  type PostEdit,
  postsService,
} from '@/services/posts.service';
import { storageService } from '@/services/storage.service';
import { IMAGE_CACHE_NAME } from '@/utils/constants';
import { queryKeys } from '@/utils/query-keys';

async function forgetImage(imagePath: string) {
  await storageService.removeImage(imagePath);
  if (!('caches' in window)) return;
  const cache = await caches.open(IMAGE_CACHE_NAME);
  const copies = (await cache.keys()).filter(({ url }) =>
    url.includes(imagePath),
  );
  await Promise.all(copies.map((request) => cache.delete(request)));
}

/** Edit (author only) and delete (author or team leader) actions of a post. */
export function useManagePost(post: Post, onDone: () => void) {
  const client = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation('posts');

  const showError = (error: Error, fallback: string) =>
    toast({
      title: error.message.includes('trip_closed') ? t('tripClosed') : fallback,
      variant: 'destructive',
    });

  const update = useMutation({
    networkMode: 'always',
    mutationFn: (edit: PostEdit) => postsService.updatePost(post.id, edit),
    onSuccess: (updated) => {
      putPost(client, updated);
      onDone();
    },
    onError: (error) => showError(error, t('updateFailed')),
  });

  const remove = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await postsService.deletePost(post.id);
      // A leftover file is invisible to members, so this may fail quietly.
      if (post.image_path)
        await forgetImage(post.image_path).catch((err) =>
          console.warn('Could not remove the photo file:', err),
        );
    },
    onSuccess: () => {
      onDone();
      dropPost(client, post.team_id, post.id);
      void client.invalidateQueries({
        queryKey: queryKeys.teamStats(post.team_id),
      });
    },
    onError: (error) => showError(error, t('deleteFailed')),
  });

  return { update, remove };
}
