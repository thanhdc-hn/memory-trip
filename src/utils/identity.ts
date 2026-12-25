import { STORAGE_KEY } from '@/utils/constants';
import storage from '@/utils/storage';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function getOrCreate(key: string, create: () => string): string {
  const existing = storage.get<string>(key);
  if (existing) return existing;
  const value = create();
  storage.set(key, value);
  return value;
}

/** Public id attached to this person's hearts. */
export function getUserId(): string {
  return getOrCreate(STORAGE_KEY.USER_ID, () => crypto.randomUUID());
}

/**
 * Older versions used a browser fingerprint, which identical phones share.
 * Called when joining a team, where no earlier hearts depend on the old id.
 */
export function replaceFingerprintId(): void {
  if (!UUID.test(getUserId())) storage.remove(STORAGE_KEY.USER_ID);
}

/** Secret proving ownership of posts and comments made on this device. */
export function getDeviceToken(): string {
  return getOrCreate(STORAGE_KEY.DEVICE_TOKEN, () =>
    `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', ''),
  );
}
