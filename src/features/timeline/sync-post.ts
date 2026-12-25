import type { QueryClient } from '@tanstack/react-query';

import {
  type Post,
  type TimelineSort,
  postsService,
} from '@/services/posts.service';
import { queryKeys } from '@/utils/query-keys';

import {
  type TimelineData,
  hasPost,
  removePost,
  upsertPost,
} from './timeline-cache';

const SORTS: TimelineSort[] = ['created_at', 'taken_at'];

function updateTimelines(
  client: QueryClient,
  teamId: string,
  update: (data: TimelineData, sort: TimelineSort) => TimelineData,
) {
  for (const sort of SORTS) {
    client.setQueryData<TimelineData>(
      queryKeys.timeline(teamId, sort),
      (data) => data && update(data, sort),
    );
  }
}

export function putPost(client: QueryClient, post: Post): void {
  updateTimelines(client, post.team_id, (data, sort) =>
    upsertPost(data, post, sort),
  );
}

export function dropPost(
  client: QueryClient,
  teamId: string,
  postId: string,
): void {
  updateTimelines(client, teamId, (data) => removePost(data, postId));
}

/** Loads one post into the cached timelines. Returns whether it was new. */
export async function syncPost(
  client: QueryClient,
  teamId: string,
  postId: string,
): Promise<boolean> {
  const post = await postsService.getPost(postId);
  if (!post) {
    dropPost(client, teamId, postId);
    return false;
  }
  const known = SORTS.some((sort) =>
    hasPost(client.getQueryData(queryKeys.timeline(teamId, sort)), postId),
  );
  putPost(client, post);
  return !known;
}

/** Marks posts or comments as created on this device. */
export function addMyContent(client: QueryClient, ids: string[]): void {
  client.setQueryData<string[]>(queryKeys.myContent, (mine) => [
    ...new Set([...(mine ?? []), ...ids]),
  ]);
}
