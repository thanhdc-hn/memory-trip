import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { publicTeamService } from '@/services/public-team.service';
import type { JoinResult, TeamPreview } from '@/services/public-team.service';
import { STORAGE_KEY, URL_PATH } from '@/utils/constants.ts';
import { markLeaderNoticeSeen } from '@/utils/leader-notice';
import storage from '@/utils/storage.ts';
import { enterTeam } from '@/utils/trip-session';

/** Whether this device already belongs to the team behind an invite code. */
async function isCurrentTeam(inviteCode: string): Promise<boolean> {
  const hasJoined =
    storage.get<string>(STORAGE_KEY.TEAM_ID) &&
    storage.get<string>(STORAGE_KEY.NICKNAME);
  if (!hasJoined) return false;
  const current = await publicTeamService.getCurrentTeam();
  return current?.invite_code === inviteCode;
}

export function usePublicTeam(inviteCode: string | undefined) {
  const [team, setTeam] = useState<TeamPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!inviteCode) {
      setLoading(false);
      return;
    }

    const fetchTeam = async () => {
      try {
        setLoading(true);
        const data = await publicTeamService.getTeamByInviteCode(inviteCode);

        if (data && (await isCurrentTeam(data.invite_code))) {
          navigate(URL_PATH.TIMELINE, { replace: true });
          return;
        }

        setTeam(data);
      } catch (err) {
        console.error('Failed to fetch team:', err);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchTeam();
  }, [inviteCode, navigate]);

  /** Loads the preview again after the team changed. */
  const refreshTeam = useCallback(async () => {
    if (!inviteCode) return;
    try {
      setTeam(await publicTeamService.getTeamByInviteCode(inviteCode));
    } catch (err) {
      console.error('Failed to refresh team:', err);
    }
  }, [inviteCode]);

  /** Opens the timeline on success, otherwise reports why joining failed. */
  const joinTeam = async (
    nickname: string,
    password?: string,
  ): Promise<JoinResult['status'] | 'error'> => {
    if (!team) return 'not_found';
    try {
      const create = team.join_mode === 'create';
      const result = await publicTeamService.joinTeam({
        code: team.invite_code,
        nickname,
        password,
        create,
      });
      if (result.status === 'ok') {
        // The join page has already told them that they lead the team.
        if (create) markLeaderNoticeSeen(result.team_id);
        await enterTeam(result.team_id, nickname, URL_PATH.TIMELINE);
      }
      return result.status;
    } catch (err) {
      console.error('Failed to join team:', err);
      return 'error';
    }
  };

  return { team, loading, failed, joinTeam, refreshTeam };
}
