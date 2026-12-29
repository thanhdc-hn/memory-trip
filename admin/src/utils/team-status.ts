import dayjs from 'dayjs';

import type { Team } from '@admin/services/team.service';

export type TeamStatus = 'Active' | 'Locked' | 'Closed';

/** Closed wins over locked, as a closed trip is also read-only. */
export function getTeamStatus({
  close_at,
  is_locked,
}: Pick<Team, 'close_at' | 'is_locked'>): TeamStatus {
  if (close_at && !dayjs(close_at).isAfter(dayjs())) return 'Closed';
  return is_locked ? 'Locked' : 'Active';
}
