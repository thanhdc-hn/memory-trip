import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { addMyContent } from '@/features/timeline/sync-post';
import { offlineQuery } from '@/lib/query-client';
import { commentsService } from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import { STORAGE_KEY } from '@/utils/constants';
import { queryKeys } from '@/utils/query-keys';
import storage from '@/utils/storage';

export function useComments(post: Post, defaultName: string) {
  const client = useQueryClient();

  const query = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.comments(post.id),
    queryFn: () => commentsService.getComments(post.id),
  });

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.comments(post.id) }),
      client.invalidateQueries({ queryKey: queryKeys.engagement(post.id) }),
    ]);

  const add = useMutation({
    // Fail right away when offline instead of waiting silently.
    networkMode: 'always',
    mutationFn: (body: string) =>
      commentsService.addComment({
        post_id: post.id,
        team_id: post.team_id,
        author_name: storage.get<string>(STORAGE_KEY.NICKNAME) || defaultName,
        body,
      }),
    onSuccess: (comment) => {
      addMyContent(client, [comment.id]);
      return refresh();
    },
  });

  const remove = useMutation({
    networkMode: 'always',
    mutationFn: commentsService.deleteComment,
    onSuccess: refresh,
  });

  return { query, add, remove };
}
