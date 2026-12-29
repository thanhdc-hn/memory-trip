import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';

import { QuitTeamDialog } from '@/components/timeline/QuitTeamDialog';
import { PostFooter } from '@/components/timeline/post-footer';
import { useLeaderNotice } from '@/hooks/use-team-leader';
import i18n from '@/i18n';
import type { Post } from '@/services/posts.service';
import {
  type PublicTeam,
  publicTeamService,
} from '@/services/public-team.service';
import { queryKeys } from '@/utils/query-keys';
import { leaveTeam } from '@/utils/trip-session';

import { ManageTeamModal } from './manage-team-modal';
import { ResetPasswordModal } from './reset-password-modal';

vi.mock('@/utils/trip-session', () => ({ leaveTeam: vi.fn() }));

const team: PublicTeam = {
  id: 't1',
  name: 'Trip',
  invite_code: 'trip',
  is_locked: false,
  has_password: true,
  is_leader: true,
  leader_name: 'An',
  password_pending: true,
};
const date = '2026-12-01T00:00:00Z';
const members = ['Binh', 'Chi'].map((nickname) => ({
  id: nickname.toLowerCase(),
  nickname,
  joined_at: date,
  last_seen_at: date,
}));
const post: Post = {
  id: 'p1',
  team_id: 't1',
  author_name: 'Binh',
  caption: 'hi',
  image_path: null,
  created_at: date,
  taken_at: date,
  location: null,
};

let client: QueryClient;
const cachedTeam = () => client.getQueryData<PublicTeam>(queryKeys.currentTeam);
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const setPassword = vi.spyOn(publicTeamService, 'setPassword');
const getMembers = vi.spyOn(publicTeamService, 'getMembers');
const transfer = vi.spyOn(publicTeamService, 'transferLeadership');

beforeEach(async () => {
  await i18n.changeLanguage('en');
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.currentTeam, team);
  client.setQueryDefaults(queryKeys.myContent, { staleTime: Infinity });
  client.setQueryData(queryKeys.myContent, []);
  setPassword.mockResolvedValue();
  getMembers.mockResolvedValue(members);
  transfer.mockResolvedValue();
});

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('ResetPasswordModal', () => {
  it('cannot be closed without a choice', () => {
    render(<ResetPasswordModal open />, { wrapper });
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('saves the new password', async () => {
    render(<ResetPasswordModal open />, { wrapper });
    const input = screen.getByLabelText('New password');
    fireEvent.change(input, { target: { value: 'abc' } });
    click('Save password');
    expect(screen.getByRole('alert')).toHaveTextContent('at least 4');
    fireEvent.change(input, { target: { value: 'beach' } });
    click('Save password');
    await waitFor(() =>
      expect(cachedTeam()).toMatchObject({
        password_pending: false,
        has_password: true,
      }),
    );
    expect(setPassword.mock.calls[0][0]).toBe('beach');
  });

  it('warns before saving an empty one', async () => {
    render(<ResetPasswordModal open />, { wrapper });
    click('Save password');
    expect(setPassword).not.toHaveBeenCalled();
    click('Continue without one');
    await waitFor(() =>
      expect(cachedTeam()).toMatchObject({
        password_pending: false,
        has_password: false,
      }),
    );
  });
});

describe('ManageTeamModal', () => {
  it('hands the role to the chosen member', async () => {
    const onClose = vi.fn();
    render(<ManageTeamModal onClose={onClose} />, { wrapper });
    click('Hand over the leader role');
    expect(await screen.findByLabelText(/Binh/)).toBeChecked();
    fireEvent.click(screen.getByLabelText(/Chi/));
    click('Hand over');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenCalledWith('chi');
    expect(cachedTeam()).toMatchObject({
      is_leader: false,
      leader_name: 'Chi',
    });
  });
});

describe('QuitTeamDialog', () => {
  const renderDialog = () =>
    render(<QuitTeamDialog open onOpenChange={() => {}} />, { wrapper });

  it('asks a leader who comes next', async () => {
    renderDialog();
    fireEvent.click(await screen.findByLabelText(/Chi/));
    click('Yes, quit team');
    expect(leaveTeam).toHaveBeenCalledWith(true, 'chi');
  });

  it('keeps a leader in the team when the role cannot move on', async () => {
    vi.mocked(leaveTeam).mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    renderDialog();
    await screen.findByLabelText(/Binh/);
    click('Yes, quit team');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('asks nothing of anyone else', () => {
    client.setQueryData(queryKeys.currentTeam, { ...team, is_leader: false });
    renderDialog();
    expect(getMembers).not.toHaveBeenCalled();
    click('Yes, quit team');
    expect(leaveTeam).toHaveBeenCalledWith(false, undefined);
  });
});

describe('posts of other people', () => {
  const renderFooter = () =>
    render(
      <PostFooter
        post={post}
        sort="created_at"
        commentCount={0}
        readOnly={false}
      />,
      { wrapper },
    );

  it('can be deleted but not edited by the leader', () => {
    renderFooter();
    click('Memory options');
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    click('Delete');
    expect(screen.getByText("Delete Binh's memory?")).toBeInTheDocument();
  });

  it('have no menu for members', () => {
    client.setQueryData(queryKeys.currentTeam, { ...team, is_leader: false });
    renderFooter();
    expect(screen.queryByRole('button', { name: 'Memory options' })).toBeNull();
  });
});

describe('useLeaderNotice', () => {
  it('shows once each time someone becomes the leader', () => {
    const { result, rerender } = renderHook(
      ({ isLeader }) => useLeaderNotice({ ...team, is_leader: isLeader }),
      { initialProps: { isLeader: false } },
    );
    expect(result.current.open).toBe(false);
    for (let i = 0; i < 2; i++) {
      rerender({ isLeader: true });
      expect(result.current.open).toBe(true);
      act(() => result.current.dismiss());
      expect(result.current.open).toBe(false);
      rerender({ isLeader: false });
    }
  });
});
