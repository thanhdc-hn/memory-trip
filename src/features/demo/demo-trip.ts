import type { InfiniteData } from '@tanstack/react-query';

import type { CommentPage } from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import type { TeamStats } from '@/services/public-team.service';
import type { Engagement } from '@/services/reactions.service';
import { queryKeys } from '@/utils/query-keys';

import { LocalQueryClient } from './local-query-client';

const DEMO_TEAM_ID = 'demo';

interface DemoPost {
  /** Key of the texts in locales/*\/demo.json. */
  key: string;
  author: string;
  /** Local time, so every visitor sees the same hours. */
  at: string;
  hearts: number;
  /** Unsplash photo id. */
  photo?: string;
  /** Author and time of each comment, in the order of the texts. */
  comments: [author: string, at: string][];
}

// Newest first, like the real timeline.
const DEMO_POSTS: DemoPost[] = [
  {
    key: 'goodbye',
    author: 'Linh',
    at: '2026-11-22T14:10',
    hearts: 5,
    comments: [
      ['Nam', '2026-11-22T14:12'],
      ['Trang', '2026-11-22T14:15'],
      ['Huy', '2026-11-22T14:21'],
    ],
  },
  {
    key: 'tent',
    author: 'Trang',
    at: '2026-11-22T07:20',
    hearts: 5,
    photo: '1504280390367-361c6d9f38f4',
    comments: [
      ['Mai', '2026-11-22T07:31'],
      ['Nam', '2026-11-22T07:34'],
    ],
  },
  {
    key: 'sunrise',
    author: 'Huy',
    at: '2026-11-22T05:52',
    hearts: 4,
    photo: '1511632765486-a01980e01a18',
    comments: [
      ['Linh', '2026-11-22T06:03'],
      ['Huy', '2026-11-22T06:05'],
    ],
  },
  {
    key: 'campfire',
    author: 'Nam',
    at: '2026-11-21T20:47',
    hearts: 5,
    photo: '1478131143081-80f7f84ca84d',
    comments: [
      ['Trang', '2026-11-21T20:55'],
      ['Mai', '2026-11-21T21:02'],
      ['Nam', '2026-11-21T21:04'],
    ],
  },
  {
    key: 'strawberries',
    author: 'Linh',
    at: '2026-11-21T10:42',
    hearts: 3,
    photo: '1464965911861-746a04b4bca6',
    comments: [['Nam', '2026-11-21T10:50']],
  },
  {
    key: 'forest',
    author: 'Trang',
    at: '2026-11-21T08:18',
    hearts: 4,
    photo: '1441974231531-c6227db76b6e',
    comments: [],
  },
  {
    key: 'waterfall',
    author: 'Huy',
    at: '2026-11-20T15:33',
    hearts: 2,
    photo: '1432405972618-c60b0225b8f9',
    comments: [
      ['Mai', '2026-11-20T15:40'],
      ['Linh', '2026-11-20T15:42'],
    ],
  },
  {
    key: 'coffee',
    author: 'Mai',
    at: '2026-11-20T10:16',
    hearts: 3,
    photo: '1495474472287-4d71bcdd2085',
    comments: [['Trang', '2026-11-20T10:20']],
  },
  {
    key: 'breakfast',
    author: 'Nam',
    at: '2026-11-20T06:51',
    hearts: 4,
    photo: '1582878826629-29b7ad1cdc43',
    comments: [['Huy', '2026-11-20T06:58']],
  },
  {
    key: 'arrival',
    author: 'Linh',
    at: '2026-11-20T05:38',
    hearts: 4,
    comments: [
      ['Huy', '2026-11-20T05:45'],
      ['Mai', '2026-11-20T05:46'],
    ],
  },
];

export interface DemoTexts {
  caption: string;
  location?: string;
  comments: string[];
}

const toIso = (local: string) => new Date(local).toISOString();

/** Spread over the first digits, which drive the tilt of the frame. */
const toPostId = (index: number) =>
  `${(index * 5 + 2).toString(16).padStart(8, '0')}-0000-4000-8000-00000000000${index}`;

export const demoStats: TeamStats = {
  memory_count: DEMO_POSTS.length,
  member_count: new Set(DEMO_POSTS.map((post) => post.author)).size,
  first_memory_at: toIso(DEMO_POSTS[DEMO_POSTS.length - 1].at),
  last_memory_at: toIso(DEMO_POSTS[0].at),
};

export function createDemoTrip(texts: Record<string, DemoTexts>) {
  const client = new LocalQueryClient();
  client.setQueryData(queryKeys.myContent, []);

  const posts = DEMO_POSTS.map((demo, index): Post => {
    const { caption, location, comments } = texts[demo.key];
    const id = toPostId(index);
    const imageUrl =
      demo.photo &&
      `https://images.unsplash.com/photo-${demo.photo}?auto=format&fit=crop&w=1000&q=80`;

    client.setQueryData<Engagement>(queryKeys.engagement(id), {
      heartCount: demo.hearts,
      hasHearted: false,
      commentCount: demo.comments.length,
    });
    const page: CommentPage = {
      comments: demo.comments
        .map(([author_name, at], i) => ({
          id: `${id}-${i}`,
          post_id: id,
          team_id: DEMO_TEAM_ID,
          author_name,
          body: comments[i],
          created_at: toIso(at),
        }))
        .reverse(),
      nextCursor: null,
    };
    client.setQueryData<InfiniteData<CommentPage>>(queryKeys.comments(id), {
      pages: [page],
      pageParams: [null],
    });
    if (imageUrl) {
      for (const resized of [true, false])
        client.setQueryData(
          queryKeys.image(imageUrl, `undefinedxundefined:${resized}`),
          imageUrl,
        );
    }

    return {
      id,
      team_id: DEMO_TEAM_ID,
      author_name: demo.author,
      caption,
      location: location ?? null,
      image_path: imageUrl ?? null,
      created_at: toIso(demo.at),
      taken_at: toIso(demo.at),
    };
  });

  return { client, posts };
}
