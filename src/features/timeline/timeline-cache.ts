import type { InfiniteData } from '@tanstack/react-query';

import type {
  Post,
  PostCursor,
  PostPage,
  TimelineSort,
} from '@/services/posts.service';

export type TimelineData = InfiniteData<PostPage, PostCursor | null>;

const isNewer = (a: Post, b: Post, sort: TimelineSort) => {
  const diff = Date.parse(a[sort]) - Date.parse(b[sort]);
  return diff !== 0 ? diff > 0 : a.id > b.id;
};

/** All loaded posts, without the repeats a refetch may briefly leave. */
export function flattenPosts(data: TimelineData | undefined): Post[] {
  const seen = new Set<string>();
  return (data?.pages ?? []).flatMap((page) =>
    page.posts.filter((post) => !seen.has(post.id) && seen.add(post.id)),
  );
}

export function hasPost(data: TimelineData | undefined, id: string): boolean {
  return !!data?.pages.some((page) => page.posts.some((p) => p.id === id));
}

export function removePost(data: TimelineData, id: string): TimelineData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      posts: page.posts.filter((p) => p.id !== id),
    })),
  };
}

/** Inserts or moves a post to its sorted place within the loaded pages. */
export function upsertPost(
  data: TimelineData,
  post: Post,
  sort: TimelineSort,
): TimelineData {
  const base = removePost(data, post.id);
  if (base.pages.length === 0) return data;

  let pageIndex = base.pages.findIndex((page) =>
    page.posts.some((p) => isNewer(post, p, sort)),
  );
  if (pageIndex === -1) {
    // Older than everything loaded: a later page will bring it, if any.
    if (base.pages.at(-1)!.nextCursor) return base;
    pageIndex = base.pages.length - 1;
  }

  const posts = [...base.pages[pageIndex].posts];
  const at = posts.findIndex((p) => isNewer(post, p, sort));
  posts.splice(at === -1 ? posts.length : at, 0, post);

  return {
    ...base,
    pages: base.pages.map((page, i) =>
      i === pageIndex ? { ...page, posts } : page,
    ),
  };
}
