import type { Handler } from '@netlify/functions';

import {
  TEAM_COLUMNS,
  errorResponse,
  successResponse,
  supabase,
  validateAdmin,
} from '../lib/server';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const authError = validateAdmin(event);
  if (authError) return authError;

  try {
    const { name, invite_code, post_limit } = JSON.parse(event.body || '{}');

    if (!name || !invite_code) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Name and Invite Code are required' }),
      };
    }

    const { data, error } = await supabase
      .from('teams')
      .insert([
        {
          name,
          invite_code,
          post_limit: post_limit ?? null,
        },
      ])
      .select(TEAM_COLUMNS)
      .single();

    if (error) throw error;

    return successResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
};
