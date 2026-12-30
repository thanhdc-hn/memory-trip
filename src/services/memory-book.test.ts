import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '@/i18n';
import type { PostComment } from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import type { PublicTeam } from '@/services/public-team.service';

import { createMemoryBook } from './memory-book.service';

const db = vi.hoisted(() => ({
  posts: [] as unknown[],
  comments: [] as unknown[],
  commentsError: null as Error | null,
}));

vi.mock('@/lib/supabase', () => {
  const query = (table: string) => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      order: () => builder,
      range: async (from: number, to: number) =>
        table === 'posts'
          ? { data: db.posts.slice(from, to + 1), error: null }
          : {
              data: db.comments.slice(from, to + 1),
              error: db.commentsError,
            },
    };
    return builder;
  };
  return {
    supabase: {
      from: query,
      rpc: async (_name: string, { p_post_ids }: { p_post_ids: string[] }) => ({
        data: p_post_ids.map((post_id, i) => ({
          post_id,
          heart_count: i * 2,
          has_hearted: false,
          comment_count: 0,
        })),
        error: null,
      }),
    },
  };
});
vi.mock('@/services/storage.service', () => ({
  storageService: { getNonTransformedUrl: async (path: string) => path },
}));

const team = { id: 'team', name: 'Đà <Lạt>' } as PublicTeam;

const post = (id: string, extra: Partial<Post> = {}): Post => ({
  id,
  team_id: team.id,
  author_name: 'An',
  caption: `Caption ${id}`,
  image_path: `${id}.webp`,
  created_at: '2026-08-12T12:00:00Z',
  taken_at: '2026-08-12T12:00:00Z',
  location: null,
  ...extra,
});

const comment = (id: string, post_id: string, body = id): PostComment => ({
  id,
  post_id,
  body,
  team_id: team.id,
  author_name: 'Bình',
  created_at: '2026-08-12T12:00:00Z',
});

const fetchMock = vi.fn(async (url: string) =>
  url.startsWith('gone')
    ? { ok: false, status: 400 }
    : { ok: true, blob: async () => new Blob(['image']) },
);

async function openBook() {
  const book = await createMemoryBook(team);
  const html = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(book!.file);
  });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return { missing: book!.missing, html, doc };
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  db.posts = [];
  db.comments = [];
  db.commentsError = null;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createMemoryBook', () => {
  it('keeps everything about each memory, under its day', async () => {
    db.posts = [
      post('1'),
      post('2', { location: 'Hồ Xuân Hương' }),
      post('3', { image_path: null, taken_at: '2026-08-14T12:00:00Z' }),
    ];
    db.comments = [comment('Đẹp quá', '2'), comment('Nhớ ghê', '2')];
    const { doc, missing } = await openBook();

    expect(missing).toBe(0);
    expect([...doc.querySelectorAll('h2')].map((h) => h.textContent)).toEqual([
      'Aug 12, 2026',
      'Aug 14, 2026',
    ]);
    const cover = doc.querySelector('.cover')!.textContent;
    expect(cover).toContain('Đà <Lạt>');
    expect(cover).toContain('Aug 12, 2026 – Aug 14, 2026');
    expect(cover).toContain('3 memories');
    expect(cover).toContain('@Bình');

    const memories = [...doc.querySelectorAll('.memory')];
    expect(memories.map((m) => m.querySelectorAll('img').length)).toEqual([
      1, 1, 0,
    ]);
    expect(memories[0].textContent).not.toContain('❤️');
    expect(memories[1].textContent).toContain('Hồ Xuân Hương');
    expect(memories[1].textContent).toContain('❤️ 2');
    expect(memories[1].querySelectorAll('.comments li')).toHaveLength(2);
    expect(memories[2].querySelector('.note')!.textContent).toBe('Caption 3');
  });

  it('shows what people typed as text, never as markup', async () => {
    const attack = `"><img src=x onerror=alert(1)><script>alert(1)</script>`;
    db.posts = [
      post('1', { caption: attack, author_name: attack, location: attack }),
    ];
    db.comments = [comment('c', '1', attack)];
    const { doc } = await openBook();

    expect(doc.querySelectorAll('script, [onerror]')).toHaveLength(0);
    expect(doc.querySelectorAll('img')).toHaveLength(1);
    expect(doc.querySelector('img')!.alt).toBe(attack);
    expect(doc.querySelector('.comments li')!.textContent).toContain(attack);
  });

  it('works without a network', async () => {
    db.posts = [post('1')];
    const { doc, html } = await openBook();
    expect(html).not.toMatch(/https?:\/\//);
    expect(doc.querySelector('img')!.src).toMatch(/^data:/);
  });

  it('retries a photo, then marks it as missing', async () => {
    db.posts = [post('gone'), post('1')];
    const { doc, missing } = await openBook();
    expect(missing).toBe(1);
    expect(fetchMock.mock.calls.filter(([url]) => url === 'gone.webp')).toEqual(
      [
        ['gone.webp', { signal: undefined }],
        ['gone.webp', { signal: undefined }],
      ],
    );
    expect(doc.querySelector('.missing')).not.toBeNull();
    expect(doc.body.textContent).toContain('Caption gone');
  });

  it('loads comments past the server row limit', async () => {
    db.posts = [post('1')];
    db.comments = Array.from({ length: 1001 }, (_, i) => comment(`${i}`, '1'));
    const { doc } = await openBook();
    expect(doc.querySelectorAll('.comments li')).toHaveLength(1001);
  });

  it('folds a long list of comments after the first few', async () => {
    const comments = (postId: string, count: number) =>
      Array.from({ length: count }, (_, i) =>
        comment(`${postId}-${i}`, postId),
      );
    db.posts = [post('1'), post('2')];
    db.comments = [...comments('1', 7), ...comments('2', 8)];
    const { doc } = await openBook();
    const [short, long] = doc.querySelectorAll('.memory');

    expect(short.querySelector('details')).toBeNull();
    expect(short.querySelectorAll('.comments li')).toHaveLength(7);

    expect(long.querySelector('.meta')!.textContent).toContain('💬 8');
    expect(long.querySelector('.more')!.textContent).toBe(
      'Show 3 more comments',
    );
    expect(long.querySelectorAll('details li')).toHaveLength(3);
    expect(
      doc.querySelector(long.querySelector('.to-top')!.getAttribute('href')!),
    ).toBe(long.querySelector('.comments'));
    expect(
      [...long.querySelectorAll('.comments li')].map((li) => li.textContent),
    ).toEqual(comments('2', 8).map(({ body }) => `@Bình ${body}`));
  });

  it('fails instead of saving a book without its comments', async () => {
    db.posts = [post('1')];
    db.commentsError = new Error('offline');
    // A font still being read after the last test crashes jsdom.
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(createMemoryBook(team)).rejects.toThrow('offline');
  });

  it('makes nothing for an empty trip', async () => {
    expect(await createMemoryBook(team)).toBeNull();
  });
});
