import type { Handler } from '@netlify/functions';

import {
  TEAM_COLUMNS,
  errorResponse,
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
    const { data, error } = await supabase
      .from('teams')
      .select(
        `${TEAM_COLUMNS}, password_hash, posts(image_path), team_members(nickname, is_leader)`,
      )
      .order('created_at', { ascending: false });

    if (error) throw error;

    const teams = (data || []).map(
      ({ posts, team_members: members, password_hash, ...team }: any) => ({
        ...team,
        has_password: password_hash !== null,
        leader_name: members.find((m: any) => m.is_leader)?.nickname ?? null,
        member_count: members.length,
        post_count: posts.length,
        image_count: posts.filter((p: any) => !!p.image_path).length,
      }),
    );

    return successResponse(teams);
  } catch (error) {
    return errorResponse(error);
  }
};
