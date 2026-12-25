import { useQuery } from '@tanstack/react-query';

import { offlineQuery } from '@/lib/query-client';
import { publicTeamService } from '@/services/public-team.service';
import { queryKeys } from '@/utils/query-keys';

export function useTeamStats(teamId: string | null) {
  const { data } = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.teamStats(teamId ?? ''),
    queryFn: () => publicTeamService.getTeamStats(teamId!),
    enabled: !!teamId,
    refetchOnWindowFocus: true,
  });
  return data ?? null;
}
