# Self-Hosting & Deployment Guide

This guide walks you through deploying your own instance of **Memory Trip** from scratch:
a Supabase backend (database + storage) and two Netlify sites built from this repository: the public app, and
a separate admin site (`admin/`) with the serverless functions that manage teams.

---

## 1. Prerequisites

- [Node.js](https://nodejs.org/) 22+ and [pnpm](https://pnpm.io/) (`npm i -g pnpm`)
- A free [Supabase](https://supabase.com/) account
- A free [Netlify](https://netlify.com/) account
- A clone of this repository

---

## 2. Set Up Supabase

### 2.1 Create a project

1. Go to the Supabase dashboard → **New project**.
2. Pick a name, a strong database password, and a region close to your users.
3. Wait for the project to finish provisioning.

### 2.2 Run the database schema

1. Open **SQL Editor** in the Supabase dashboard.
2. Run every file in `supabase/migrations/`, one at a time, in file name order:
   `20260603_schema.sql`, `20261225_hardening_and_memories.sql`, `20261229_team_leader.sql`, then `20261230_comment_limits.sql`.

This creates the tables, RLS policies, the private `memory-images` storage bucket, and the
functions the app calls.

### 2.3 Allow public Realtime channels

In **Realtime → Settings**, keep **Allow public access** on. New posts, hearts and comments are
announced on a public channel whose name contains the secret team id; messages carry ids only.

### 2.4 Collect your credentials

From **Project Settings → API**, copy:

| Value                     | Used as                              |
| ------------------------- | ------------------------------------ |
| Project URL               | `VITE_SUPABASE_URL` / `SUPABASE_URL` |
| `anon` public key         | `VITE_SUPABASE_ANON_KEY`             |
| `service_role` secret key | `SUPABASE_SERVICE_ROLE_KEY`          |

> ⚠️ The `service_role` key bypasses Row Level Security. Keep it server-side only — never put it in a `VITE_*` variable.

---

## 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill it in:

```env
# ===== Client-side (Vite - exposed to browser) =====
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
VITE_SUPABASE_PRO=<true if the project has image transformations, else false>
# Admin site only: invite links and QR codes point here
VITE_PUBLIC_SITE_URL=<URL of the public app>

# ===== Server-side (functions of the admin site only) =====
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ADMIN_PASSWORD=<the-admin-login-password>
ADMIN_SECRET=<a-random-secret, e.g. openssl rand -hex 32>
```

Notes:

- `ADMIN_PASSWORD` is the password you type on the admin site.
- `ADMIN_SECRET` signs admin sessions and must stay on the server. Never put it in a `VITE_*` variable: those are readable by anyone who opens the site.
- Changing `ADMIN_PASSWORD` or `ADMIN_SECRET` signs out every admin.

---

## 4. Run Locally

```bash
pnpm install
pnpm dev
```

The app runs at `http://localhost:5173`.

The admin site needs its functions, which only run under the Netlify dev server. Install the Netlify CLI
(`npm i -g netlify-cli`), then run this from the repository root and open `http://localhost:8888`:

```bash
pnpm dev:admin
```

---

## 5. Deploy to Netlify

Push your repo to GitHub/GitLab, then import it into Netlify **twice** (**Add new site → Import an existing
project**): once for each site below.

### 5.1 Public app

| Setting           | Value        |
| ----------------- | ------------ |
| Base directory    | _(empty)_    |
| Package directory | _(empty)_    |
| Build command     | `pnpm build` |
| Publish directory | `dist`       |

Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_PRO`. This site needs no
secrets: do not add the `service_role` key or the admin variables here.

SPA routing is already handled by `public/_redirects` (`/* /index.html 200`).

### 5.2 Admin site

| Setting             | Value                     |
| ------------------- | ------------------------- |
| Base directory      | _(empty)_                 |
| Build command       | `pnpm build:admin`        |
| Publish directory   | `admin/dist`              |
| Functions directory | `admin/netlify/functions` |

If Netlify shows a **Package directory** field, you can set it to `admin` instead: the other values then come
from `admin/netlify.toml`.

Environment variables: `VITE_PUBLIC_SITE_URL` (URL of the public app; the build stops without it),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `ADMIN_SECRET`.

The site publishes these functions under `/.netlify/functions/`: `admin-login`, `admin-teams-list`,
`admin-teams-create`, `admin-teams-update`, `admin-teams-delete`, `admin-teams-clear-data`,
`admin-teams-reset-password`, `admin-teams-members`, `admin-teams-set-leader`, `admin-storage`.

On Android, open the site in Chrome and choose **Add to Home screen → Install** to use it as an app.

### 5.3 Your contact address and privacy page

Set `CONTACT_EMAIL` and `CONTACT_ZALO` in `src/utils/constants.ts` to your own (an empty
`CONTACT_ZALO` hides Zalo), and check that the text in
`src/i18n/locales/*/privacy.json` matches how you run your instance.

### 5.4 Which site gets deployed

Both sites watch the same repository. `scripts/netlify-ignore.mjs` (set in `netlify.toml`) skips the build of a site
when no file it uses has changed; the first line of the deploy log says why. Changes to `package.json`, the lockfile
or code shared by both (such as `src/components/ui`) deploy both sites.

To deploy the admin site by hand instead, choose **Stop builds** in its build settings, set the constants at the top
of `scripts/deploy-admin.mjs` to your own sites, sign in with `netlify login` and run `pnpm deploy:admin`. It builds and
uploads the files on your machine, including uncommitted changes. Add `--draft` to get a preview URL first. On any
branch other than `develop` it asks before going on.

After changing an environment variable, use **Trigger deploy → Deploy project without cache**: a normal deploy can
be skipped, because no file has changed.

### 5.5 Moving admin out of an existing site

For an instance where `/admin` was still part of the public app:

1. Create the admin site (5.2) from the branch with this change, and check it with section 6.
2. Deploy the public app. `/admin` and its functions are gone from it.
3. Delete `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` and `ADMIN_SECRET` from the public site.
4. Delete old deploys of the public site, or replace the `service_role` key and update it on the admin site:
   functions of old deploys stay reachable at their own URL and keep the variables they were deployed with.

---

## 6. Post-Deploy Checklist

- [ ] Open the site — the home page loads.
- [ ] Open the admin site and log in with `ADMIN_PASSWORD`.
- [ ] Create a team and copy its link: it starts with the URL of the public app.
- [ ] Join that team from the public flow: you choose the password and become the leader. Post a memory with an image.
- [ ] Confirm the image appears (the bucket is private; the app loads images through signed URLs).
- [ ] Join the same team on a second device: a new post there shows up on the first one without a reload.
- [ ] Install the PWA ("Add to Home Screen") to verify the service worker.

---

## 7. Troubleshooting

| Symptom                         | Likely cause                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| Admin login always fails        | Wrong `ADMIN_PASSWORD`, or `ADMIN_SECRET` is not set; wait 10 minutes after too many tries |
| Joining a team always fails     | `20261225_hardening_and_memories.sql` has not been run                                     |
| New posts need a reload         | Public access is off in Realtime settings                                                  |
| Images upload but don't display | Storage bucket/policies not created — re-run the schema                                    |
| Posts can't be created          | Missing `x-team-id` flow, or team is locked / past `close_at`                              |
| Admin site shows no teams       | `SUPABASE_SERVICE_ROLE_KEY` missing or invalid on the admin site                           |
| Admin build fails right away    | `VITE_PUBLIC_SITE_URL` is missing or not a full URL                                        |
| 404 on page refresh             | `_redirects` not published, or wrong publish directory                                     |

---

## 8. Upgrading an Existing Instance to `20261225`

This migration removes functions the previous app version calls, so ship both together.
A step-by-step checklist with SQL checks (in Vietnamese) is in
[docs/operations/supabase-upgrade-checklist.md](./docs/operations/supabase-upgrade-checklist.md).

1. Back up the database.
2. Compare the policies in **Authentication → Policies** (including `storage.objects`) with
   `20260603_schema.sql`. Policies are combined with OR: one you added by hand under another name
   would stay active and could keep data open.
3. On the admin site, set a **new** `ADMIN_SECRET` and a **new** `ADMIN_PASSWORD`. On the public site, delete
   `VITE_SUPABASE_ADMIN_SECRET`. The old secret was part of the public JavaScript bundle.
4. Run `20261225_hardening_and_memories.sql`, then deploy the app right away. It is safe to run again.
5. Go through the checklist in section 6. Installed apps pick up the new version the next time they
   are opened or refreshed; until then, joining and hearts can fail on the old one.

Posts made before the upgrade have no recorded owner, so nobody can edit or delete them in the app.
