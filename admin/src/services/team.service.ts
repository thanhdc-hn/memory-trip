import storage from '@/utils/storage.ts';

import { STORAGE_KEY } from '@admin/utils/constants';

export interface Team {
  id: string;
  name: string;
  invite_code: string;
  /** Nobody has chosen a password since the team was created or reset. */
  password_pending: boolean;
  is_locked: boolean;
  created_at: string;
  close_at?: string | null;
  post_limit?: number | null;
  // Only in the list of teams.
  has_password?: boolean;
  leader_name?: string | null;
  member_count?: number;
  post_count?: number;
  image_count?: number;
}

export interface TeamMember {
  id: string;
  nickname: string;
  is_leader: boolean;
  joined_at: string;
  last_seen_at: string;
}

export type CreateTeamInput = {
  name: string;
  invite_code: string;
  post_limit?: number | null;
};

export type UpdateTeamInput = {
  name?: string;
  invite_code?: string;
  is_locked?: boolean;
  close_at?: string | null;
  post_limit?: number | null;
};

async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = storage.get<string>(STORAGE_KEY.ADMIN_AUTH_TOKEN);

  const headers = {
    'Content-Type': 'application/json',
    'x-admin-auth': token || '',
    ...options.headers,
  };

  const response = await fetch(`/.netlify/functions/${endpoint}`, {
    ...options,
    headers,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'API request failed');
  }

  return result.data;
}

export const teamService = {
  async login(password: string): Promise<{ token: string; expiresAt: number }> {
    return apiFetch('admin-login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  async getTeams(): Promise<Team[]> {
    return apiFetch<Team[]>('admin-teams-list');
  },

  async createTeam(input: CreateTeamInput): Promise<Team> {
    return apiFetch<Team>('admin-teams-create', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateTeam(id: string, input: UpdateTeamInput): Promise<Team> {
    return apiFetch<Team>('admin-teams-update', {
      method: 'POST',
      body: JSON.stringify({ id, ...input }),
    });
  },

  async deleteTeam(id: string): Promise<void> {
    await apiFetch('admin-teams-delete', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  },

  async clearTeamData(id: string): Promise<void> {
    await apiFetch('admin-teams-clear-data', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  },

  async resetPassword(id: string): Promise<void> {
    await apiFetch('admin-teams-reset-password', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  },

  async getMembers(id: string): Promise<TeamMember[]> {
    return apiFetch(`admin-teams-members?id=${encodeURIComponent(id)}`);
  },

  async setLeader(id: string, memberId: string): Promise<void> {
    await apiFetch('admin-teams-set-leader', {
      method: 'POST',
      body: JSON.stringify({ id, member_id: memberId }),
    });
  },

  async toggleTeamLock(id: string, isLocked: boolean): Promise<Team> {
    return this.updateTeam(id, { is_locked: isLocked });
  },

  async getStorageUsage(): Promise<{ total_size: number }> {
    return apiFetch('admin-storage');
  },
};
