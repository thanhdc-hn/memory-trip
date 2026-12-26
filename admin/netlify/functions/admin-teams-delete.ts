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
        body: JSON.stringify({ error: 'ID is required' }),
      };
    }

    // 1. Remove all images for this team. Continue on failure so the team
    //    record can still be deleted.
    await removeTeamImages(id).catch((err) =>
      console.error('Error deleting team images from storage:', err),
    );

    // 2. Delete the team's posts (in case there is no ON DELETE CASCADE).
    const { error: postsError } = await supabase
      .from('posts')
      .delete()
      .eq('team_id', id);

    if (postsError) throw postsError;

    // 3. Delete the team itself.
    const { error } = await supabase.from('teams').delete().eq('id', id);

    if (error) throw error;

    return successResponse({ deleted: id });
  } catch (error) {
    return errorResponse(error);
  }
};
