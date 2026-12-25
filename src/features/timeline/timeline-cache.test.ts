import { describe, expect, it } from 'vitest';

import type { Post } from '@/services/posts.service';

import {
  type TimelineData,
  flattenPosts,
  removePost,
  upsertPost,
} from './timeline-cache';

const post = (id: string, day: number, takenDay = day): Post => ({
  id,
  team_id: 't',
  author_name: 'A',
  caption: id,
  image_path: null,
  created_at: new Date(Date.UTC(2026, 7, day)).toISOString(),
  taken_at: new Date(Date.UTC(2026, 7, takenDay)).toISOString(),
  location: null,
});

const timeline = (hasMore: boolean): TimelineData => ({
  pages: [
    { posts: [post('e', 9), post('d', 7)], nextCursor: { value: '', id: 'd' } },
    {
      posts: [post('c', 5), post('b', 3)],
      nextCursor: hasMore ? { value: '', id: 'b' } : null,
    },
  ],
  pageParams: [null, { value: '', id: 'd' }],
});

const ids = (data: TimelineData) => flattenPosts(data).map((p) => p.id);

describe('timeline cache', () => {
  it('places new posts by the active sort order', () => {
    expect(
      ids(upsertPost(timeline(true), post('x', 10), 'created_at')),
    ).toEqual(['x', 'e', 'd', 'c', 'b']);
    expect(
      ids(upsertPost(timeline(true), post('x', 10, 4), 'taken_at')),
    ).toEqual(['e', 'd', 'c', 'x', 'b']);
  });

  it('adds a post older than the loaded range only at the very end', () => {
    expect(ids(upsertPost(timeline(true), post('x', 1), 'created_at'))).toEqual(
      ['e', 'd', 'c', 'b'],
    );
    expect(
      ids(upsertPost(timeline(false), post('x', 1), 'created_at')),
    ).toEqual(['e', 'd', 'c', 'b', 'x']);
  });

  it('replaces and moves an edited post without duplicating it', () => {
    const edited = { ...post('e', 9, 4), caption: 'edited' };
    const next = upsertPost(timeline(true), edited, 'taken_at');
    expect(ids(next)).toEqual(['d', 'c', 'e', 'b']);
    expect(flattenPosts(next)[2].caption).toBe('edited');
  });

  it('fills an empty timeline', () => {
    const empty: TimelineData = {
      pages: [{ posts: [], nextCursor: null }],
      pageParams: [null],
    };
    expect(ids(upsertPost(empty, post('x', 1), 'created_at'))).toEqual(['x']);
  });

  it('keeps the next page reachable after a removal', () => {
    const next = removePost(timeline(true), 'b');
    expect(ids(next)).toEqual(['e', 'd', 'c']);
    expect(next.pages[1].nextCursor).not.toBeNull();
  });

  it('hides posts repeated across pages', () => {
    const data = timeline(true);
    data.pages[1].posts.unshift(data.pages[0].posts[1]);
    expect(ids(data)).toEqual(['e', 'd', 'c', 'b']);
  });
});
