import { supabase } from '@/lib/supabase';

/** What anyone holding an invite code may see. */
export interface TeamPreview {
  name: string;
  invite_code: string;
  is_locked: boolean;
  has_password: boolean;
  close_at?: string | null;
  post_limit?: number | null;
}

/** A team this device has joined. The id doubles as the access key. */
export interface PublicTeam extends TeamPreview {
  id: string;
}

export interface TeamStats {
  memory_count: number;
  member_count: number;
  first_memory_at: string | null;
  last_memory_at: string | null;
}

export type JoinResult =
  | { status: 'ok'; team_id: string }
  | { status: 'not_found' | 'closed' | 'wrong_password' | 'throttled' };

export const publicTeamService = {
  /** The team from the `x-team-id` header, or `null` if it no longer exists. */
  async getCurrentTeam(): Promise<PublicTeam | null> {
    const { data, error } = await supabase.rpc('get_current_team');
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

  async joinTeam(code: string, password?: string): Promise<JoinResult> {
    const { data, error } = await supabase.rpc('join_team', {
      p_invite_code: code,
      p_password: password || null,
    });
    if (error) throw error;
    return data;
  },

  async getTeamStats(teamId: string): Promise<TeamStats> {
    const { data, error } = await supabase.rpc('get_team_stats', {
      p_team_id: teamId,
    });

    if (error) throw error;
    return data as TeamStats;
  },
};
