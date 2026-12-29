import { useQuery } from '@tanstack/react-query';

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { offlineQuery } from '@/lib/query-client';
import { publicTeamService } from '@/services/public-team.service';
import { STORAGE_KEY } from '@/utils/constants.ts';
import { queryKeys } from '@/utils/query-keys';
import storage from '@/utils/storage.ts';
import { forgetTeam } from '@/utils/trip-session';

export function useCurrentTeam() {
  const navigate = useNavigate();
  const hasJoined =
    !!storage.get<string>(STORAGE_KEY.TEAM_ID) &&
    !!storage.get<string>(STORAGE_KEY.NICKNAME);

  const { data, isPending, isError, fetchStatus, refetch } = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.currentTeam,
    queryFn: publicTeamService.getCurrentTeam,
    enabled: hasJoined,
    // Picks up a closed trip or a new post limit when the app is reopened.
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!hasJoined) navigate('/');
    // The team was deleted.
    else if (data === null) void forgetTeam();
  }, [hasJoined, data, navigate]);

  const unavailable =
    !data && (isError || (isPending && fetchStatus === 'paused'));

  return {
    team: data ?? null,
    loading: isPending && !unavailable,
    /** Nothing cached and the server cannot be reached. */
    unavailable,
    retry: refetch,
  };
}
