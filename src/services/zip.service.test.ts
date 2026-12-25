import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Post } from '@/services/posts.service';
import { generateImagesZip } from '@/services/zip.service';

vi.mock('@/services/storage.service', () => ({
  storageService: { getNonTransformedUrl: async (path: string) => path },
}));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

const post = (id: string): Post => ({
  id,
  team_id: 't',
  author_name: 'Đỗ Hà',
  caption: null,
  image_path: id,
  created_at: '2026-09-01T12:00:00Z',
  taken_at: '2026-08-12T12:00:00Z',
  location: null,
});

afterEach(() => vi.unstubAllGlobals());

describe('generateImagesZip', () => {
  it('skips failed downloads and names files by photo date', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === 'gone'
          ? { ok: false, status: 400 }
          : { ok: true, blob: async () => new Blob(['image-bytes']) },
      ),
    );
    const zip = await generateImagesZip([post('gone'), post('ok')]);
    const { files } = await JSZip.loadAsync(await zip.arrayBuffer());
    expect(Object.keys(files)).toEqual(['002_2026-08-12_do_ha.webp']);
  });
});
