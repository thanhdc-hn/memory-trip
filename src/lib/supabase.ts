import { createClient } from '@supabase/supabase-js';

import { STORAGE_KEY } from '@/utils/constants';
import { getDeviceToken } from '@/utils/identity';
import storage from '@/utils/storage';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Read once: joining or leaving a team reloads the page.
const teamId = storage.get<string>(STORAGE_KEY.TEAM_ID);

/**
 * Whether the team changed after this page was loaded: in another tab, or before
 * the Back button brought the page back. Its requests still use the old team.
 */
export const isTeamOutdated = (): boolean =>
  storage.get<string>(STORAGE_KEY.TEAM_ID) !== teamId;

window.addEventListener('pageshow', ({ persisted }) => {
  if (persisted && isTeamOutdated()) window.location.reload();
});

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    headers: {
      ...(teamId && { 'x-team-id': teamId }),
      'x-device-token': getDeviceToken(),
    },
  },
});
