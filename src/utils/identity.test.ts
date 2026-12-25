import { beforeEach, describe, expect, it } from 'vitest';

import {
  getDeviceToken,
  getUserId,
  replaceFingerprintId,
} from '@/utils/identity';

beforeEach(() => localStorage.clear());

describe('identity', () => {
  it('creates stable, unrelated ids', () => {
    expect(getUserId()).toBe(getUserId());
    expect(getDeviceToken()).toBe(getDeviceToken());
    expect(getDeviceToken()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('keeps an old fingerprint until the next join', () => {
    // Stored raw (not JSON) by older versions.
    localStorage.setItem('memory_user_id', 'abc123fingerprint');
    expect(getUserId()).toBe('abc123fingerprint');
    replaceFingerprintId();
    expect(getUserId()).not.toBe('abc123fingerprint');
  });

  it('keeps a random id when joining another team', () => {
    const id = getUserId();
    replaceFingerprintId();
    expect(getUserId()).toBe(id);
  });
});
