import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from '@/lib/query-client';
import { postsService } from '@/services/posts.service';
import { storageService } from '@/services/storage.service';
import { queryKeys } from '@/utils/query-keys';

import { outboxDb } from './outbox-db';
import { useOutboxStore } from './outbox-store';

vi.mock('@/services/posts.service', () => ({
  postsService: { createPost: vi.fn(), getPost: vi.fn() },
}));
vi.mock('@/services/storage.service', () => ({
  storageService: { uploadPostImage: vi.fn() },
}));

const createPost = vi.mocked(postsService.createPost);
const getPost = vi.mocked(postsService.getPost);
const upload = vi.mocked(storageService.uploadPostImage);

const TEAM = 'team-1';
const draft = (id: string, image: Blob | null = null) => ({
  id,
  team_id: TEAM,
  author_name: 'A',
  caption: id,
  taken_at: '2026-08-12T00:00:00Z',
  location: null,
  image,
});
const outbox = () => useOutboxStore.getState();
const setOnline = (value: boolean) =>
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
/** `add` starts sending without waiting for it. */
const settled = () => vi.waitFor(() => expect(outbox().sendingId).toBeNull());

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  setOnline(true);
  createPost.mockReset().mockResolvedValue();
  getPost.mockReset().mockResolvedValue(null);
  upload.mockReset().mockResolvedValue('teams/team-1/x.webp');
  for (const { id } of await outboxDb.load(TEAM)) await outboxDb.remove(id);
  useOutboxStore.setState({ items: [], sendingId: null });
  queryClient.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('outbox', () => {
  it('sends in order, uploads the photo first and forgets sent items', async () => {
    await outbox().add([draft('a', new Blob(['x'])), draft('b')]);
    await vi.waitFor(() => expect(outbox().items).toEqual([]));

    expect(upload).toHaveBeenCalledOnce();
    expect(createPost.mock.calls.map(([post]) => post)).toEqual([
      { ...withoutImage(draft('a')), image_path: 'teams/team-1/x.webp' },
      { ...withoutImage(draft('b')), image_path: null },
    ]);
    expect(await outboxDb.load(TEAM)).toEqual([]);
    expect(queryClient.getQueryData(queryKeys.myContent)).toEqual(['a', 'b']);
  });

  it('keeps items across a restart while offline, then sends them', async () => {
    setOnline(false);
    await outbox().add([draft('a')]);
    expect(createPost).not.toHaveBeenCalled();

    useOutboxStore.setState({ items: [] }); // app restarted
    await outbox().open(TEAM);
    expect(outbox().items).toHaveLength(1);

    setOnline(true);
    await outbox().flush();
    expect(createPost).toHaveBeenCalledOnce();
    expect(outbox().items).toEqual([]);
  });

  it('does not load items of another team', async () => {
    setOnline(false);
    await outbox().add([draft('a')]);
    await outbox().open('team-2');
    expect(outbox().items).toEqual([]);
    expect(await outboxDb.load(TEAM)).toHaveLength(1);
  });

  it('retries by itself after a network error', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    createPost.mockRejectedValueOnce({ message: 'Failed to fetch', code: '' });
    await outbox().add([draft('a')]);
    await vi.waitFor(() => expect(createPost).toHaveBeenCalledOnce());
    await settled();
    expect(outbox().items[0].status).toBe('pending');

    await vi.advanceTimersByTimeAsync(6_000);
    await vi.waitFor(() => expect(outbox().items).toEqual([]));
    expect(createPost).toHaveBeenCalledTimes(2);
  });

  it('marks refused items as failed and continues with the rest', async () => {
    createPost.mockRejectedValueOnce({ message: 'trip_full', code: 'P0001' });
    await outbox().add([draft('a'), draft('b')]);
    await vi.waitFor(() => expect(createPost).toHaveBeenCalledTimes(2));
    await settled();
    expect(outbox().items).toMatchObject([{ id: 'a', status: 'failed' }]);

    await outbox().retry('a');
    expect(outbox().items).toEqual([]);
  });

  it('treats a refusal as sent when an earlier try was saved', async () => {
    upload.mockRejectedValueOnce({ message: 'RLS', statusCode: '403' });
    getPost.mockResolvedValue({ id: 'a', team_id: TEAM } as any);
    await outbox().add([draft('a', new Blob(['x']))]);
    await vi.waitFor(() => expect(outbox().items).toEqual([]));
    expect(createPost).not.toHaveBeenCalled();
  });
});

function withoutImage({ image: _image, ...post }: ReturnType<typeof draft>) {
  return post;
}
