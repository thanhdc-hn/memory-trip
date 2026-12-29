import storage from '@/utils/storage';

const getStorageKey = (teamId: string) => `leader-notice-seen:${teamId}`;

export const hasSeenLeaderNotice = (teamId: string): boolean =>
  !!storage.get<boolean>(getStorageKey(teamId));

export const markLeaderNoticeSeen = (teamId: string): void =>
  storage.set(getStorageKey(teamId), true);

/** Makes the notice show again if this person gets the role back later. */
export const resetLeaderNotice = (teamId: string): void =>
  storage.remove(getStorageKey(teamId));
