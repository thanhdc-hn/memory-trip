import { useQuery } from '@tanstack/react-query';

import { offlineQuery } from '@/lib/query-client';
import { postsService } from '@/services/posts.service';
import { queryKeys } from '@/utils/query-keys';

/** Whether a post or comment was created on this device. */
export function useIsMine(contentId: string): boolean {
  const { data } = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.myContent,
    queryFn: postsService.getMyContentIds,
    staleTime: Infinity,
    select: (ids) => ids.includes(contentId),
  });
  return data ?? false;
}
