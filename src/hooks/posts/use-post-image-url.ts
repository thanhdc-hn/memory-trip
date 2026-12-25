import { useQuery } from '@tanstack/react-query';

import {
  type PostImageOptions,
  getPostImageUrl,
} from '@/features/posts/utils/getPostImageUrl';
import { offlineQuery } from '@/lib/query-client';
import type { Post } from '@/services/posts.service';
import { SIGNED_URL_TTL_S } from '@/services/storage.service';
import { queryKeys } from '@/utils/query-keys';

const RENEW_BEFORE_MS = 10 * 60 * 1000;

export function usePostImageUrl(post: Post, options: PostImageOptions = {}) {
  const { width, quality, useTransformation } = options;
  const { data, isError, isFetching, refetch } = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.image(
      post.image_path ?? '',
      `${width}x${quality}:${useTransformation}`,
    ),
    queryFn: () => getPostImageUrl(post, options),
    enabled: !!post.image_path,
    staleTime: SIGNED_URL_TTL_S * 1000 - RENEW_BEFORE_MS,
  });

  return {
    imageUrl: data ?? null,
    failed: isError && !data,
    /** Call when the image fails to load: the signed URL may have expired. */
    renew: () => {
      if (!isFetching) void refetch();
    },
  };
}
