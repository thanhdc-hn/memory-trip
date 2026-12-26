// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  ADMIN_SESSION_MS,
  createAdminToken,
  isAdminPassword,
  verifyAdminToken,
} from './admin-token';

const credentials = { password: 'pässword', secret: 's'.repeat(32) };
const NOW = 1_800_000_000_000;

describe('admin token', () => {
  it('accepts its own token until it expires', () => {
    const { token, expiresAt } = createAdminToken(credentials, NOW);
    expect(expiresAt).toBe(NOW + ADMIN_SESSION_MS);
    expect(verifyAdminToken(token, credentials, NOW)).toBe(true);
    expect(verifyAdminToken(token, credentials, expiresAt)).toBe(false);
  });

  it('never contains the password', () => {
    const { token } = createAdminToken(credentials, NOW);
    expect(token).not.toContain(credentials.password);
  });

  it('rejects an extended expiry', () => {
    const { token } = createAdminToken(credentials, NOW);
    const forged = `${NOW * 2}.${token.split('.')[1]}`;
    expect(verifyAdminToken(forged, credentials, NOW)).toBe(false);
  });

  it('is invalidated by a new password or secret', () => {
    const { token } = createAdminToken(credentials, NOW);
    expect(
      verifyAdminToken(token, { ...credentials, password: 'other' }, NOW),
    ).toBe(false);
    expect(
      verifyAdminToken(token, { ...credentials, secret: 'other' }, NOW),
    ).toBe(false);
  });

  it.each(['', '.', 'abc', 'a.b.c', `${NOW * 2}.`, 'NaN.x'])(
    'rejects malformed token %j',
    (token) => expect(verifyAdminToken(token, credentials, NOW)).toBe(false),
  );

  it('compares passwords exactly', () => {
    expect(isAdminPassword('pässword', credentials.password)).toBe(true);
    expect(isAdminPassword('password', credentials.password)).toBe(false);
    expect(isAdminPassword(undefined, credentials.password)).toBe(false);
  });
});
