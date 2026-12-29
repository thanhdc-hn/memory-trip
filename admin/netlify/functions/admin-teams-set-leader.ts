import type { Handler } from '@netlify/functions';

import {
  errorResponse,
  jsonError,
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
    const { id, member_id: memberId } = JSON.parse(event.body || '{}');
    if (!id || !memberId)
      return jsonError(400, 'Team ID and member ID are required');

    const { error } = await supabase.rpc('assign_team_leader', {
      p_team_id: id,
      p_member_id: memberId,
    });

    if (error) throw error;

    return successResponse({ id });
  } catch (error) {
    return errorResponse(error);
  }
};
