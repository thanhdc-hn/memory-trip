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
    const { id } = JSON.parse(event.body || '{}');
    if (!id) return jsonError(400, 'Team ID is required');

    // The leader, or the next person to join without one, sets a new password.
    const { error } = await supabase
      .from('teams')
      .update({ password_hash: null, password_pending: true })
      .eq('id', id)
      .select('id')
      .single();

    if (error) throw error;

    return successResponse({ id });
  } catch (error) {
    return errorResponse(error);
  }
};
