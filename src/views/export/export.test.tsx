import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MemoryRouter } from 'react-router-dom';

import i18n from '@/i18n';
import { exportService } from '@/services/export.service';
import type { Post } from '@/services/posts.service';
import { STORAGE_KEY } from '@/utils/constants';

import ExportPage from './index';

const team = { id: 'team', name: 'Trip' };

vi.mock('@/hooks/use-current-team', () => ({
  useCurrentTeam: () => ({ team, loading: false }),
}));
vi.mock('@/hooks/posts/use-post-image-url', () => ({
  usePostImageUrl: (post: Post) => ({
    imageUrl: post.image_path && 'blob:photo',
    renew: vi.fn(),
  }),
}));
vi.mock('react-intersection-observer', () => ({
  useInView: () => ({ ref: vi.fn(), inView: false }),
}));

const post = (id: string, image_path: string | null): Post => ({
  id,
  image_path,
  team_id: team.id,
  author_name: 'An',
  caption: id,
  created_at: '2026-01-01T00:00:00Z',
  taken_at: '2026-01-01T00:00:00Z',
  location: null,
});

async function openPage(posts: Post[]) {
  vi.spyOn(exportService, 'fetchExportablePosts').mockResolvedValue(posts);
  render(
    <MemoryRouter>
      <ExportPage />
    </MemoryRouter>,
  );
  // Settles the first page of memories.
  await vi.waitFor(() =>
    expect(document.querySelector('.animate-pulse')).toBeNull(),
  );
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const seen = () => localStorage.getItem(STORAGE_KEY.EXPORT_TUTORIAL_SEEN);

beforeEach(async () => {
  localStorage.clear();
  window.scrollTo = vi.fn();
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Export tutorial', () => {
  it('runs on the first visit and leaves nothing selected', async () => {
    await openPage([post('text', null), post('photo', 'photo.jpg')]);

    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByText(/up to 40 memories/)).toBeInTheDocument();
    expect(screen.getByText('1 memory selected')).toBeInTheDocument();
    expect(
      document.querySelector('[data-tour="first-post"] [data-tour="cover"]'),
    ).not.toBeNull();
    expect(document.querySelector('[data-tour="create-album"]')).not.toBeNull();

    click('Next');
    click('Next');
    click('Done');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('1 memory selected')).toBeNull();
    expect(seen()).toBe('true');
  });

  it('does not run again once skipped, but can be reopened', async () => {
    await openPage([post('photo', 'photo.jpg')]);
    click('Skip');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(seen()).toBe('true');

    click('Tutorial');
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
  });

  it('leaves out the cover when there are no photos', async () => {
    await openPage([post('text', null)]);
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
  });

  it('waits for a trip with memories', async () => {
    await openPage([]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tutorial' })).toBeDisabled();
    expect(seen()).toBeNull();
  });
});
