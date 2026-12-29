import dayjs from 'dayjs';

import { useMemo, useState } from 'react';

import { type PublicTeam, isReadOnly } from '@/services/public-team.service';
import storage from '@/utils/storage';

const SHOW_INTERVAL = 6 * 60 * 60 * 1000; // 6 hours

const getStorageKey = (teamId: string) => `closure-warning-shown:${teamId}`;

function isDue(teamId?: string, closeAt?: string | null): boolean {
  if (!teamId || !closeAt || !dayjs(closeAt).isAfter(dayjs())) return false;
  const last = storage.get<number>(getStorageKey(teamId)) ?? 0;
  return Date.now() - last >= SHOW_INTERVAL;
}

/** Whether to warn that the trip closes soon, at most once every 6 hours. */
export function useClosureWarning(team: PublicTeam | null) {
  const teamId = !team || isReadOnly(team) ? undefined : team.id;
  const closeAt = team?.close_at;
  const due = useMemo(() => isDue(teamId, closeAt), [teamId, closeAt]);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const warning = `${teamId}:${closeAt}`;

  return {
    open: due && dismissedFor !== warning,
    dismiss: () => {
      if (teamId) storage.set(getStorageKey(teamId), Date.now());
      setDismissedFor(warning);
    },
  };
}
