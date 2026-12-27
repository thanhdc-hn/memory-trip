import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicTeam } from '@/services/public-team.service';
import { downloadBlob } from '@/utils/download-blob';
import { getMobilePlatform } from '@/utils/install';

import { useMemoryBook } from './use-memory-book';

const book = { file: new File(['book'], 'trip_memory_book.html'), missing: 0 };

vi.mock('@/services/memory-book.service', () => ({
  createMemoryBook: async () => book,
}));
vi.mock('@/utils/download-blob', () => ({ downloadBlob: vi.fn() }));
vi.mock('@/utils/install', () => ({ getMobilePlatform: vi.fn() }));

const team = { id: 'team', name: 'Trip' } as PublicTeam;
const share = vi.fn();

async function build() {
  const { result } = renderHook(() => useMemoryBook());
  await act(() => result.current.start(team));
  return result;
}

beforeEach(() => {
  vi.mocked(getMobilePlatform).mockReturnValue('ios');
  vi.mocked(downloadBlob).mockClear();
  share.mockReset().mockResolvedValue(undefined);
  Object.assign(navigator, { share, canShare: () => true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
  vi.restoreAllMocks();
});

describe('useMemoryBook', () => {
  it('waits for a tap on phones that can share files', async () => {
    const result = await build();
    expect(result.current.ready).toBe(book);
    expect(downloadBlob).not.toHaveBeenCalled();

    await act(() => result.current.share(book));
    expect(share).toHaveBeenCalledWith({ files: [book.file] });
    expect(result.current.ready).toBe(book);

    act(() => result.current.save(book));
    expect(downloadBlob).toHaveBeenCalledWith(book.file, book.file.name);
    expect(result.current.ready).toBeNull();
  });

  it.each([
    ['a computer', null, true],
    ['a phone that cannot share files', 'android', false],
  ] as const)('downloads right away on %s', async (_, platform, canShare) => {
    vi.mocked(getMobilePlatform).mockReturnValue(platform);
    Object.assign(navigator, { canShare: () => canShare });
    const result = await build();
    expect(downloadBlob).toHaveBeenCalledOnce();
    expect(result.current.ready).toBeNull();
  });

  it.each([
    ['AbortError', 0],
    ['InvalidStateError', 0],
    ['NotAllowedError', 1],
  ])('after a share %s downloads %i time(s)', async (name, downloads) => {
    share.mockRejectedValue(new DOMException('', name));
    const result = await build();
    await act(() => result.current.share(book));
    expect(downloadBlob).toHaveBeenCalledTimes(downloads);
  });
});
