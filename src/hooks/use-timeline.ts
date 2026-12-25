import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { dropPost, syncPost } from '@/features/timeline/sync-post';
import { flattenPosts } from '@/features/timeline/timeline-cache';
import { offlineQuery } from '@/lib/query-client';
import {
  type PostCursor,
  type TeamChange,
  type TimelineSort,
  postsService,
} from '@/services/posts.service';
import { queryKeys } from '@/utils/query-keys';

const SCROLLED_AWAY_PX = 500;

export function useTimeline(teamId: string | null, sort: TimelineSort) {
  const client = useQueryClient();
  const [newPostsCount, setNewPostsCount] = useState(0);

  const query = useInfiniteQuery({
    ...offlineQuery,
    queryKey: queryKeys.timeline(teamId ?? '', sort),
    queryFn: ({ pageParam }) => postsService.getPosts(teamId!, sort, pageParam),
    initialPageParam: null as PostCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: !!teamId,
    // Covers changes missed while the app was in the background.
    refetchOnWindowFocus: true,
  });

  const refreshAll = useCallback(async () => {
    if (!teamId) return;
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.timelines(teamId) }),
      client.invalidateQueries({ queryKey: queryKeys.allEngagement }),
      client.invalidateQueries({ queryKey: queryKeys.teamStats(teamId) }),
    ]);
  }, [client, teamId]);

  useEffect(() => {
    if (!teamId) return;

    const onChange = async ({ table, op, post_id: postId }: TeamChange) => {
      if (table !== 'posts') {
        void client.invalidateQueries({
          queryKey: queryKeys.engagement(postId),
        });
        if (table === 'post_comments')
          void client.invalidateQueries({
            queryKey: queryKeys.comments(postId),
          });
        return;
      }

      if (op === 'DELETE') {
        dropPost(client, teamId, postId);
      } else {
        const isNew = await syncPost(client, teamId, postId).catch((err) => {
          console.error('Failed to load a changed memory:', err);
          return false;
        });
        const mine = client.getQueryData<string[]>(queryKeys.myContent);
        if (
          isNew &&
          op === 'INSERT' &&
          !mine?.includes(postId) &&
          window.scrollY > SCROLLED_AWAY_PX
        )
          setNewPostsCount((count) => count + 1);
      }
      if (op !== 'UPDATE')
        void client.invalidateQueries({
          queryKey: queryKeys.teamStats(teamId),
        });
    };

    return postsService.subscribeToChanges(teamId, onChange, refreshAll);
  }, [client, teamId, refreshAll]);

  const posts = useMemo(() => flattenPosts(query.data), [query.data]);
  const resetNewPostsCount = useCallback(() => setNewPostsCount(0), []);

  return {
    posts,
    loading: query.isPending && query.fetchStatus !== 'paused',
    failed: !query.data && (query.isError || query.fetchStatus === 'paused'),
    isLoadingMore: query.isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    hasMore: query.hasNextPage,
    loadMore: query.fetchNextPage,
    refresh: refreshAll,
    newPostsCount,
    resetNewPostsCount,
  };
}
