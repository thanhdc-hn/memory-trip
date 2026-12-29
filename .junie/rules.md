### Coding Rules

- Use named imports for React (e.g., `import { useState, useEffect } from 'react'`) instead of `React.useState`.
- Use `src/utils/storage.ts` for all `localStorage` operations.
- Avoid using heading tags like `h1`, `h2`, etc. Prefer `div`, `span`, or `p` with appropriate styling.
- Follow mobile-first design (max-width 768px, centered).
- Use kebab-case for file and folder names.
- Ensure all admin features are protected by the `useAdminAuth` hook/logic.
- Admin is a separate site in `admin/` (alias `@admin/*`). It may import from `src/`; `src/` must never import from `admin/`.
- Admin Architecture:
  - NEVER call Supabase directly from the frontend for admin CRUD operations (teams management).
  - Use Netlify Functions (`admin/netlify/functions/admin-*`) as the backend layer for admin actions.
  - Netlify Functions must use `SUPABASE_SERVICE_ROLE_KEY` to interact with Supabase.
  - All admin API requests must include the `x-admin-auth` header containing the session token
    returned by `admin-login`. Never put a secret in a `VITE_*` variable.
- SQL Schema & RLS Rules (source of truth: `supabase/migrations`, tested in `supabase/tests`):
  - `teams`: service role only. Clients go through `find_team_by_invite_code`, `join_team` and `get_current_team`.
  - `posts`, `post_reactions`, `post_comments`: every request MUST send the `x-team-id` header matching the row's team.
  - The team id is the access key of a team: never return it to someone who has not joined.
  - `team_members`: service role only. Passwords are bcrypt hashes in `teams.password_hash`: never send them to a browser, the admin site included.
  - Every change to members, the leader or the password locks the team row first, and a team with members always has one leader.
  - `is_locked` only blocks new posts and new members (`is_team_open`). Past `close_at` a trip is read-only (`is_trip_closed`, `isReadOnly()` in the app).
  - Leader-only RPCs call `assert_team_leader`. The leader can delete any post or comment, but only authors edit posts.
  - Comments: at most 10 a minute per device, 60 a minute per team and 200 per post, enforced by `enforce_comment_rules`. Keep `COMMENT_LIMIT` in the app in step.
  - Editing or deleting own content goes through RPCs that check the `x-device-token` header against `content_owners`.
  - A closed or full team is enforced by the `posts_enforce_rules` trigger, not only by the UI.
  - Realtime uses Broadcast from database triggers and sends ids only. Do not use `postgres_changes`: it cannot see the headers.
