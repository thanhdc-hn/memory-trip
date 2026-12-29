import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MemoryRouter, Route, Routes } from 'react-router-dom';

import i18n from '@/i18n';
import {
  type JoinMode,
  type TeamPreview,
  publicTeamService,
} from '@/services/public-team.service';
import { hasSeenLeaderNotice } from '@/utils/leader-notice';
import { enterTeam } from '@/utils/trip-session';

import JoinPage from './index';

vi.mock('@/utils/trip-session', () => ({ enterTeam: vi.fn() }));

const preview = (join_mode: JoinMode) => ({
  name: 'Trip 2026',
  invite_code: 'trip',
  is_locked: false,
  has_password: join_mode === 'password',
  join_mode,
});

const getTeam = vi.spyOn(publicTeamService, 'getTeamByInviteCode');
const joinTeam = vi.spyOn(publicTeamService, 'joinTeam');

const renderPage = async (mode: JoinMode, state: Partial<TeamPreview> = {}) => {
  getTeam.mockResolvedValue({ ...preview(mode), ...state });
  render(
    <MemoryRouter initialEntries={['/join/trip']}>
      <Routes>
        <Route path="/join/:inviteCode" element={<JoinPage />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Trip 2026');
};

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: /JOIN MEMORY SPACE/ }));
const typePassword = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(async () => {
  await i18n.changeLanguage('en');
  joinTeam.mockResolvedValue({ status: 'ok', team_id: 't1' });
});

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('JoinPage', () => {
  it.each<[string, JoinMode, boolean, boolean]>([
    ['keeps new people out of a locked team', 'open', false, false],
    ['lets members back into a locked team', 'member', false, true],
    ['lets nobody into a closed trip', 'member', true, false],
  ])('%s', async (_, mode, is_closed, canJoin) => {
    await renderPage(mode, { is_locked: true, is_closed });
    expect(!!screen.queryByRole('button', { name: /JOIN MEMORY SPACE/ })).toBe(
      canJoin,
    );
  });

  it('lets the first person choose the password', async () => {
    await renderPage('create');
    expect(screen.getByText(/you will lead the team/)).toBeInTheDocument();

    typePassword('Choose a team password', 'abc');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('at least 4');
    expect(joinTeam).not.toHaveBeenCalled();

    typePassword('Choose a team password', 'beach');
    submit();
    await waitFor(() => expect(enterTeam).toHaveBeenCalled());
    expect(joinTeam).toHaveBeenCalledWith(
      expect.objectContaining({ password: 'beach', create: true }),
    );
    expect(hasSeenLeaderNotice('t1')).toBe(true);
  });

  it('warns the first person before leaving the team open', async () => {
    await renderPage('create');
    submit();
    fireEvent.click(screen.getByRole('button', { name: 'Let me set one' }));
    expect(joinTeam).not.toHaveBeenCalled();

    submit();
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue without one' }),
    );
    await waitFor(() => expect(enterTeam).toHaveBeenCalled());
  });

  it('starts over when someone else was first', async () => {
    await renderPage('create');
    joinTeam.mockResolvedValue({ status: 'already_set_up' });
    getTeam.mockResolvedValue(preview('password'));
    typePassword('Choose a team password', 'beach');
    submit();
    expect(await screen.findByLabelText('Secret Key')).toHaveValue('');
    expect(screen.getByRole('alert')).toHaveTextContent(/just before you/);
    expect(enterTeam).not.toHaveBeenCalled();
  });

  it('keeps new people out while a password is awaited', async () => {
    await renderPage('waiting');
    expect(screen.queryByRole('textbox')).toBeNull();
    getTeam.mockResolvedValue(preview('open'));
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(await screen.findByRole('textbox')).toBeInTheDocument();
  });

  it.each(['open', 'member'] as const)('asks no password: %s', async (mode) => {
    await renderPage(mode);
    expect(screen.queryByLabelText('Secret Key')).toBeNull();
    submit();
    await waitFor(() => expect(enterTeam).toHaveBeenCalled());
    expect(hasSeenLeaderNotice('t1')).toBe(false);
  });
});
