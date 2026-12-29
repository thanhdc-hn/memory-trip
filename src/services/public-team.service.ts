import { supabase } from '@/lib/supabase';
import { STORAGE_KEY } from '@/utils/constants';
import storage from '@/utils/storage';

interface TeamSummary {
  name: string;
  invite_code: string;
  /** Takes no new memories or members. Also true once the trip is closed. */
  is_locked: boolean;
  /** Read-only. Missing from teams saved offline by an older version. */
  is_closed?: boolean;
  has_password: boolean;
  close_at?: string | null;
  post_limit?: number | null;
}

/** What this device has to do to join, see `team_join_mode` in the database. */
export type JoinMode = 'member' | 'create' | 'waiting' | 'password' | 'open';

/** What anyone holding an invite code may see. */
export interface TeamPreview extends TeamSummary {
  join_mode: JoinMode;
}

/** A team this device has joined. The id doubles as the access key. */
export interface PublicTeam extends TeamSummary {
  id: string;
  // Missing from teams that were saved for offline use by an older version.
  is_leader?: boolean;
  leader_name?: string | null;
  /** The leader still has to choose a password. */
  password_pending?: boolean;
}

export const isReadOnly = (team: PublicTeam): boolean =>
  team.is_closed ?? team.is_locked;

export interface TeamMember {
  id: string;
  nickname: string;
  joined_at: string;
  last_seen_at: string;
}

export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 50;

/** An empty password is allowed: it opens the team to anyone with the link. */
export function isPasswordTooShort(password: string): boolean {
  const { length } = password.trim();
  return length > 0 && length < PASSWORD_MIN_LENGTH;
}

export interface TeamStats {
  memory_count: number;
  member_count: number;
  first_memory_at: string | null;
  last_memory_at: string | null;
}

export type JoinResult =
  | { status: 'ok'; team_id: string }
  | {
      status:
        | 'not_found'
        | 'closed'
        | 'wrong_password'
        | 'throttled'
        // The team changed since its preview was loaded.
        | 'setup_required'
        | 'already_set_up'
        | 'password_pending';
    };

interface JoinInput {
  code: string;
  nickname: string;
  password?: string;
  /** Sets the password as the first person in the team. */
  create: boolean;
}

export const publicTeamService = {
  /** The team from the `x-team-id` header, or `null` if it no longer exists. */
  async getCurrentTeam(): Promise<PublicTeam | null> {
    const { data, error } = await supabase.rpc('get_current_team', {
      p_nickname: storage.get<string>(STORAGE_KEY.NICKNAME),
    });
    if (error) throw error;
    return data;
  },

  async getTeamByInviteCode(code: string): Promise<TeamPreview | null> {
    const { data, error } = await supabase.rpc('find_team_by_invite_code', {
      p_invite_code: code,
    });
    if (error) throw error;
    return data;
  },

  async joinTeam({
    code,
    nickname,
    password,
    create,
  }: JoinInput): Promise<JoinResult> {
    const { data, error } = await supabase.rpc('join_team', {
      p_invite_code: code,
      p_password: password || null,
      p_nickname: nickname,
      p_create: create,
    });
    if (error) throw error;
    return data;
  },

  /** Leader only. */
  async setPassword(password: string): Promise<void> {
    const { error } = await supabase.rpc('set_team_password', {
      p_password: password || null,
    });
    if (error) throw error;
  },

  /** Leader only. Everyone else in the team, best successor first. */
  async getMembers(): Promise<TeamMember[]> {
    const { data, error } = await supabase.rpc('get_team_members');
    if (error) throw error;
    return data ?? [];
  },

  /** Leader only. */
  async transferLeadership(memberId: string): Promise<void> {
    const { error } = await supabase.rpc('transfer_leadership', {
      p_member_id: memberId,
    });
    if (error) throw error;
  },

  async leaveTeam(successorId?: string): Promise<void> {
    const { error } = await supabase.rpc('leave_team', {
      p_successor_id: successorId ?? null,
    });
    if (error) throw error;
  },

  async getTeamStats(teamId: string): Promise<TeamStats> {
    const { data, error } = await supabase.rpc('get_team_stats', {
      p_team_id: teamId,
    });

    if (error) throw error;
    return data as TeamStats;
  },
};
