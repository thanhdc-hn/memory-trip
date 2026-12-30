import { outboxDb } from '@/features/outbox/outbox-db';
import { clearOfflineCache } from '@/lib/query-client';
import { isTeamOutdated } from '@/lib/supabase';
import { publicTeamService } from '@/services/public-team.service';
import { IMAGE_CACHE_NAME, STORAGE_KEY } from '@/utils/constants';
import { replaceFingerprintId } from '@/utils/identity';
import storage from '@/utils/storage';

async function clearTripData(teamId: string | null): Promise<void> {
  const unsent = teamId ? await outboxDb.load(teamId).catch(() => []) : [];
  await Promise.allSettled([
    clearOfflineCache(),
    'caches' in window ? caches.delete(IMAGE_CACHE_NAME) : undefined,
    ...unsent.map((item) => outboxDb.remove(item.id)),
  ]);
}

// Both reload the page so the Supabase client picks up the new team id.

export async function enterTeam(
  teamId: string,
  nickname: string,
  url: string,
): Promise<void> {
  const previousId = storage.get<string>(STORAGE_KEY.TEAM_ID);
  // Unsent memories of the previous team are kept for when it is rejoined.
  if (previousId !== teamId) await clearTripData(null);
  replaceFingerprintId();
  storage.set(STORAGE_KEY.TEAM_ID, teamId);
  storage.set(STORAGE_KEY.NICKNAME, nickname.trim());
  window.location.assign(url);
}

const LEAVE_TIMEOUT_MS = 3000;

/**
 * Leaves the team for good. A leader has to reach the server, so that the role
 * passes on; anyone else can also leave while offline.
 */
export async function leaveTeam(
  asLeader = false,
  successorId?: string,
): Promise<void> {
  if (asLeader) {
    await publicTeamService.leaveTeam(successorId);
  } else {
    await Promise.race([
      publicTeamService
        .leaveTeam()
        .catch((err) => console.warn('Could not tell the team:', err)),
      new Promise((resolve) => setTimeout(resolve, LEAVE_TIMEOUT_MS)),
    ]);
  }
  await forgetTeam();
}

/** Clears the team from this device only. */
export async function forgetTeam(): Promise<void> {
  // Another team was joined since this page was loaded. Keep that one.
  if (isTeamOutdated()) {
    window.location.assign('/');
    return;
  }
  const teamId = storage.get<string>(STORAGE_KEY.TEAM_ID);
  storage.remove(STORAGE_KEY.TEAM_ID);
  storage.remove(STORAGE_KEY.NICKNAME);
  await clearTripData(teamId);
  window.location.assign('/');
}
