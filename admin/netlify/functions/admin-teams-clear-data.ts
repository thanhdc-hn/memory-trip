import type { Handler } from '@netlify/functions';

import {
  errorResponse,
  removeTeamImages,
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

    if (!id) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Team ID is required' }),
      };
    }

    // Remove images first. Continue on failure to clear the database records.
    await removeTeamImages(id).catch((err) =>
      console.error('Error deleting team images from storage:', err),
    );

    const { count, error } = await supabase
      .from('posts')
      .delete({ count: 'exact' })
      .eq('team_id', id);

    if (error) throw error;

    return successResponse({ cleared: id, postsDeleted: count ?? 0 });
  } catch (error) {
    return errorResponse(error);
  }
};
