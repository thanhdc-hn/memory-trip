// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { handler as login } from '../functions/admin-login';
import { handler as listTeams } from '../functions/admin-teams-list';

const { rpc, order } = vi.hoisted(() => {
  process.env.ADMIN_PASSWORD = 'letmein';
  process.env.ADMIN_SECRET = 'x'.repeat(32);
  return { rpc: vi.fn(), order: vi.fn() };
});
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc,
    from: () => ({ select: () => ({ order }) }),
  }),
}));

const call = async (handler: any, event: object): Promise<any> => {
  const { statusCode, body } = await handler({ headers: {}, ...event });
  return { statusCode, ...JSON.parse(body) };
};
const loginWith = (password: unknown) =>
  call(login, { httpMethod: 'POST', body: JSON.stringify({ password }) });
const list = (token?: string) =>
  call(listTeams, {
    httpMethod: 'GET',
    headers: token ? { 'x-admin-auth': token } : {},
  });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  order.mockReset().mockResolvedValue({ data: [], error: null });
  process.env.ADMIN_SECRET = 'x'.repeat(32);
});

describe('admin login', () => {
  it('issues a session that other functions accept', async () => {
    const { statusCode, data } = await loginWith('letmein');
    expect(statusCode).toBe(200);
    expect((await list(data.token)).statusCode).toBe(200);
  });

  it('rejects wrong passwords and calls without a session', async () => {
    expect((await loginWith('nope')).statusCode).toBe(401);
    expect((await loginWith(undefined)).statusCode).toBe(401);
    expect((await list()).statusCode).toBe(401);
    // What the previous version accepted: the password itself, encoded.
    expect((await list(btoa('letmein'))).statusCode).toBe(401);
    expect(order).not.toHaveBeenCalled();
  });

  it('blocks even the right password once throttled', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    expect((await loginWith('letmein')).statusCode).toBe(429);
  });

  it('stays closed when the secret is missing', async () => {
    delete process.env.ADMIN_SECRET;
    expect((await loginWith('letmein')).statusCode).toBe(500);
    expect((await list('anything')).statusCode).toBe(500);
  });
});
