import { outboxDb } from '@/features/outbox/outbox-db';
import { clearOfflineCache } from '@/lib/query-client';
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

export async function leaveTeam(): Promise<void> {
  const teamId = storage.get<string>(STORAGE_KEY.TEAM_ID);
  storage.remove(STORAGE_KEY.TEAM_ID);
  storage.remove(STORAGE_KEY.NICKNAME);
  await clearTripData(teamId);
  window.location.assign('/');
}
