import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { publicTeamService } from '@/services/public-team.service';
import { STORAGE_KEY } from '@/utils/constants';
import storage from '@/utils/storage';
import { forgetTeam } from '@/utils/trip-session';

import { useCurrentTeam } from './use-current-team';

const location = { reload: vi.fn(), assign: vi.fn() };
const getCurrentTeam = vi.spyOn(publicTeamService, 'getCurrentTeam');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

// The Supabase client was created without a team, like on a page that was
// opened before joining.
beforeEach(() => {
  vi.stubGlobal('location', location);
  getCurrentTeam.mockResolvedValue(null);
  storage.set(STORAGE_KEY.TEAM_ID, 'joined-later');
  storage.set(STORAGE_KEY.NICKNAME, 'Mai');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  localStorage.clear();
});

describe('a page from before the team was joined', () => {
  it('reloads instead of asking for the team', async () => {
    renderHook(() => useCurrentTeam(), { wrapper });
    await waitFor(() => expect(location.reload).toHaveBeenCalled());
    expect(getCurrentTeam).not.toHaveBeenCalled();
    expect(storage.get(STORAGE_KEY.TEAM_ID)).toBe('joined-later');
  });

  it('never clears the new team', async () => {
    await forgetTeam();
    expect(storage.get(STORAGE_KEY.TEAM_ID)).toBe('joined-later');
    expect(storage.get(STORAGE_KEY.NICKNAME)).toBe('Mai');
    expect(location.assign).toHaveBeenCalledWith('/');
  });
});

it('clears the team this page was loaded for', async () => {
  vi.resetModules();
  const session = await import('@/utils/trip-session');
  await session.forgetTeam();
  expect(storage.get(STORAGE_KEY.TEAM_ID)).toBeNull();
  expect(storage.get(STORAGE_KEY.NICKNAME)).toBeNull();
});
