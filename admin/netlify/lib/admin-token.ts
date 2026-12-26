import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_SESSION_MS = 60 * 60 * 1000;

interface AdminCredentials {
  password: string;
  secret: string;
}

const digest = (value: string) => createHash('sha256').update(value).digest();

// The password is part of the key, so changing it invalidates open sessions.
function sign(payload: string, { password, secret }: AdminCredentials): string {
  const key = createHmac('sha256', secret).update(password).digest();
  return createHmac('sha256', key).update(payload).digest('base64url');
}

export function isAdminPassword(input: unknown, password: string): boolean {
  return (
    typeof input === 'string' &&
    timingSafeEqual(digest(input), digest(password))
  );
}

export function createAdminToken(
  credentials: AdminCredentials,
  now = Date.now(),
): { token: string; expiresAt: number } {
  const expiresAt = now + ADMIN_SESSION_MS;
  const payload = String(expiresAt);
  return { token: `${payload}.${sign(payload, credentials)}`, expiresAt };
}

export function verifyAdminToken(
  token: string,
  credentials: AdminCredentials,
  now = Date.now(),
): boolean {
  const [payload, signature, ...rest] = token.split('.');
  if (!payload || !signature || rest.length > 0) return false;
  if (!timingSafeEqual(digest(signature), digest(sign(payload, credentials))))
    return false;
  return Number(payload) > now;
}
