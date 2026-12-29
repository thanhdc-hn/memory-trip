import type { Handler } from '@netlify/functions';

import {
  errorResponse,
  jsonError,
  successResponse,
  supabase,
  validateAdmin,
} from '../lib/server';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const authError = validateAdmin(event);
  if (authError) return authError;

  try {
    const id = event.queryStringParameters?.id;
    if (!id) return jsonError(400, 'Team ID is required');

    const { data, error } = await supabase
      .from('team_members')
      .select('id, nickname, is_leader, joined_at, last_seen_at')
      .eq('team_id', id)
      .order('last_seen_at', { ascending: false });

    if (error) throw error;

    return successResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
};
