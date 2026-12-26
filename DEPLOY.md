# Self-Hosting & Deployment Guide

This guide walks you through deploying your own instance of **Memory Trip** from scratch:
a Supabase backend (database + storage) and a Netlify frontend (static site + serverless admin functions).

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
   `20260603_schema.sql`, then `20261225_hardening_and_memories.sql`.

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

# ===== Server-side (Netlify Functions only) =====
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ADMIN_PASSWORD=<the-admin-login-password>
ADMIN_SECRET=<a-random-secret, e.g. openssl rand -hex 32>
```

Notes:

- `ADMIN_PASSWORD` is the password you type on the hidden `/admin` page (open it with 5 taps on the footer, then 5 taps outside it).
- `ADMIN_SECRET` signs admin sessions and must stay on the server. Never put it in a `VITE_*` variable: those are readable by anyone who opens the site.
- Changing `ADMIN_PASSWORD` or `ADMIN_SECRET` signs out every admin.

---

## 4. Run Locally

```bash
pnpm install
pnpm dev
```

The app runs at `http://localhost:5173`.

> Local admin functions: the `/.netlify/functions/*` endpoints only run under the Netlify dev server.
> To test admin features locally, install the Netlify CLI (`npm i -g netlify-cli`) and run `netlify dev` instead of `pnpm dev`.

---

## 5. Deploy to Netlify

### 5.1 Connect the repository

1. Push your repo to GitHub/GitLab.
2. In Netlify: **Add new site → Import an existing project** and select the repo.

### 5.2 Build settings

| Setting             | Value                               |
| ------------------- | ----------------------------------- |
| Build command       | `pnpm build`                        |
| Publish directory   | `dist`                              |
| Functions directory | `netlify/functions` (auto-detected) |

If Netlify doesn't auto-detect these, add a `netlify.toml` at the repo root:

```toml
[build]
  command = "pnpm build"
  publish = "dist"
  functions = "netlify/functions"
```

SPA routing is already handled by `public/_redirects` (`/* /index.html 200`).

### 5.3 Add environment variables

In **Site settings → Environment variables**, add all 7 keys from your `.env`
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_PRO`,
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `ADMIN_SECRET`).

### 5.4 Your contact address and privacy page

Set `CONTACT_EMAIL` and `CONTACT_ZALO` in `src/utils/constants.ts` to your own (an empty
`CONTACT_ZALO` hides Zalo), and check that the text in
`src/i18n/locales/*/privacy.json` matches how you run your instance.

### 5.5 Deploy

Trigger a deploy. Netlify builds the static site into `dist/` and publishes the admin
functions under `/.netlify/functions/`:

- `admin-login`, `admin-teams-list`, `admin-teams-create`, `admin-teams-update`,
  `admin-teams-delete`, `admin-teams-clear-data`, `admin-storage`

---

## 6. Post-Deploy Checklist

- [ ] Open the site — the home page loads.
- [ ] Tap the footer 5 times, then outside it 5 times → `/admin` appears → log in with `ADMIN_PASSWORD`.
- [ ] Create a team, then join it from the public flow and post a memory with an image.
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
| `/admin` 401 on every call      | `SUPABASE_SERVICE_ROLE_KEY` missing or invalid in Netlify env                              |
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
3. In Netlify, set a **new** `ADMIN_SECRET` and a **new** `ADMIN_PASSWORD`, and delete
   `VITE_SUPABASE_ADMIN_SECRET`. The old secret was part of the public JavaScript bundle.
4. Run `20261225_hardening_and_memories.sql`, then deploy the app right away. It is safe to run again.
5. Go through the checklist in section 6. Installed apps pick up the new version the next time they
   are opened or refreshed; until then, joining and hearts can fail on the old one.

Posts made before the upgrade have no recorded owner, so nobody can edit or delete them in the app.
