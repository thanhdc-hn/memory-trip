import { describe, expect, it, vi } from 'vitest';

import { createBatcher } from '@/utils/create-batcher';

describe('createBatcher', () => {
  it('merges concurrent loads and shares duplicates', async () => {
    const loadMany = vi.fn(
      async (keys: string[]) => new Map(keys.map((k) => [k, k.toUpperCase()])),
    );
    const load = createBatcher(loadMany);
    expect(await Promise.all([load('a'), load('b'), load('a')])).toEqual([
      'A',
      'B',
      'A',
    ]);
    expect(loadMany).toHaveBeenCalledExactlyOnceWith(['a', 'b']);
  });

  it('splits batches at the size limit', async () => {
    const loadMany = vi.fn(
      async (keys: string[]) => new Map(keys.map((k) => [k, k])),
    );
    const load = createBatcher(loadMany, { maxSize: 2 });
    await Promise.all(['a', 'b', 'c'].map(load));
    expect(loadMany.mock.calls).toEqual([[['a', 'b']], [['c']]]);
  });

  it('rejects missing keys and failed loads', async () => {
    const missing = createBatcher(async () => new Map<string, string>());
    await expect(missing('a')).rejects.toThrow('No result');
    const failing = createBatcher<string>(async () => {
      throw new Error('offline');
    });
    await expect(failing('a')).rejects.toThrow('offline');
  });
});
