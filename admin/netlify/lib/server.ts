import { createClient } from '@supabase/supabase-js';

import { verifyAdminToken } from './admin-token';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const IMAGE_BUCKET = 'memory-images';

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

/** Columns sent to the admin site. Leaves out the password hash. */
export const TEAM_COLUMNS =
  'id, name, invite_code, is_locked, close_at, post_limit, created_at, password_pending';

export function jsonError(statusCode: number, error: string) {
  return { statusCode, body: JSON.stringify({ error }) };
}

/** Admin credentials, or `null` when the site is not configured. */
export function getAdminCredentials() {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SECRET;
  return password && secret ? { password, secret } : null;
}

export function notConfiguredResponse() {
  console.error('ADMIN_PASSWORD and ADMIN_SECRET must both be set.');
  return jsonError(500, 'Admin access is not configured');
}

export function validateAdmin(event: any) {
  const credentials = getAdminCredentials();
  if (!credentials) return notConfiguredResponse();

  const token = event.headers['x-admin-auth'];
  if (!token) return jsonError(401, 'Unauthorized: Missing auth header');
  if (!verifyAdminToken(token, credentials))
    return jsonError(401, 'Unauthorized: Invalid or expired session');

  return null;
}

/** Deletes every photo in a team's folder, including ones without a post. */
export async function removeTeamImages(teamId: string) {
  const folder = `teams/${teamId}`;
  const pageSize = 100;

  for (;;) {
    // Always list from the start: each pass removes what it listed.
    const { data: files, error: listError } = await supabase.storage
      .from(IMAGE_BUCKET)
      .list(folder, { limit: pageSize, offset: 0 });
    if (listError) throw listError;
    if (!files || files.length === 0) return;

    const { error: removeError } = await supabase.storage
      .from(IMAGE_BUCKET)
      .remove(files.map((file) => `${folder}/${file.name}`));
    if (removeError) throw removeError;

    if (files.length < pageSize) return;
  }
}

export function errorResponse(error: any) {
  console.error('API Error:', error);
  return jsonError(500, error.message || 'Internal Server Error');
}

export function successResponse(data: any) {
  return {
    statusCode: 200,
    body: JSON.stringify({ data }),
  };
}
