import type { Handler } from '@netlify/functions';

import { createAdminToken, isAdminPassword } from '../lib/admin-token';
import {
  errorResponse,
  getAdminCredentials,
  notConfiguredResponse,
  successResponse,
  supabase,
} from '../lib/server';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const credentials = getAdminCredentials();
  if (!credentials) return notConfiguredResponse();

  try {
    const { data: allowed, error } = await supabase.rpc(
      'register_auth_attempt',
      {
        p_scope: 'admin',
        p_client_key: event.headers['x-nf-client-connection-ip'] ?? 'unknown',
      },
    );
    if (error) throw error;
    if (!allowed) {
      return {
        statusCode: 429,
        body: JSON.stringify({ error: 'Too many attempts. Try again later.' }),
      };
    }

    const { password } = JSON.parse(event.body || '{}');
    if (!isAdminPassword(password, credentials.password)) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized: Invalid credentials' }),
      };
    }

    return successResponse(createAdminToken(credentials));
  } catch (error) {
    return errorResponse(error);
  }
};
