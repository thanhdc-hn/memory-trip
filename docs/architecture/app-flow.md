# Memory Trip — App Flow

## User Flow (routing + security paths)

```mermaid
flowchart TD
    Start([Open app]) --> Root{"/ Home"}

    Root -->|"localStorage has team_id + nickname"| TL["/timeline"]
    Root -->|"not joined"| HomeView["Home view<br/>Hero · Recent Memories · How It Works · READY! CTA"]

    HomeView -->|"READY!"| TCM[TeamCodeModal] -->|"enter code"| JoinRoute["/join/:inviteCode"]
    QR["Scan QR / invite link"] --> JoinRoute

    JoinRoute --> JP{usePublicTeam}
    JP -->|"invalid code"| Invalid[InvalidTeamState]
    JP -->|"locked, and not a member / closed"| Archived[ArchivedTeamState]
    JP -->|"saved team == this team"| TL
    JP -->|"waiting: password was reset"| Waiting[WaitingTeamState]
    JP -->|"create: first person"| FirstCard["Nickname + choose a password<br/>(empty = none, after a warning)"]
    JP -->|"password / open / member"| JoinCard[Nickname + Password if needed]

    FirstCard -->|submit| Verify{"join_team RPC"}
    JoinCard -->|submit| Verify
    Verify -->|"wrong password / throttled / closed"| ShakeErr[Join error] --> JoinCard
    Verify -->|"ok, returns team_id"| Save["Save team_id + nickname<br/>to localStorage"]
    Save -->|"full reload -> sets x-team-id header"| TL

    TL --> TLView["Timeline view"]
    TLView --> Feed["Infinite-scroll feed (PostCard)<br/>+ realtime new posts"]
    TLView -->|"Share FAB (cooldown)"| Create[CreatePostSheet] --> Upload["compress -> outbox (IndexedDB)<br/>-> Storage + posts insert"] --> Feed
    TLView -->|"Export"| EX["/export"]
    EX --> Album["Select memories -> jsPDF album<br/>share sheet / download"]
    Feed -->|"double-tap / heart"| React["Reactions (hearts)"]
    Feed -->|"comment"| Comments[CommentsSheet]
    Feed -->|"own post"| Manage["Edit / delete"]
    Feed -->|"any post, leader only"| LeaderDelete["Delete"]
    TLView -->|"leader only"| ManageTeam["Manage team:<br/>password, hand over the role"]
```

## Architecture & Data Security Layers

```mermaid
flowchart LR
    subgraph Client["React PWA (Vite)"]
        Views["Views: Home / Join / Timeline / Export"]
        Hooks["Hooks + TanStack Query + Zustand"]
        Svc["Services"]
    end

    subgraph ClientPath["Client data path (posts/teams read)"]
        PostsSvc["posts.service / public-team.service"]
        SB["Supabase JS client<br/>sends x-team-id + x-device-token"]
    end

    subgraph AdminPath["Admin site (admin/, own Netlify site)"]
        Dash["Dashboard"]
        TeamSvc["team.service<br/>sends x-admin-auth header"]
        NF["Netlify Functions<br/>admin-login, admin-teams-*, admin-storage"]
        SRK["SUPABASE_SERVICE_ROLE_KEY<br/>(server only, bypasses RLS)"]
    end

    DB[("Supabase<br/>Postgres + Storage + Realtime<br/>teams · members · posts · reactions · comments · RLS")]

    Views --> Hooks --> Svc
    Svc --> PostsSvc --> SB -->|"RLS by team_id"| DB
    Dash --> TeamSvc --> NF --> SRK --> DB
    DB -.->|"Broadcast from DB triggers (ids only)"| SB
```

## Notes

- **Sample trip** (`/demo`) shows the real timeline cards with data from `src/features/demo` and
  `locales/*/demo.json`. Its own query client answers everything locally, so it never calls Supabase.
- **Privacy** (`/privacy`) describes what the app stores and which services it calls. Update
  `locales/*/privacy.json` and `UPDATED_AT` in `src/views/privacy` whenever that changes.
- **Home** auto-redirects joined users (localStorage `team_id` + `nickname`) to
  `/timeline`; otherwise the READY! CTA opens `TeamCodeModal`.
- **Join** (`usePublicTeam`) handles invalid/locked teams, the returning-user
  shortcut, the `join_team` RPC (which checks the password and
  counts failed tries), then saves to localStorage and does
  a **full page reload** so the Supabase client picks up the `x-team-id` header.
- **Timeline** uses cursor paging + a Realtime Broadcast subscription, a
  cooldown-gated Share FAB feeding `CreatePostSheet`, and an Export route producing the jsPDF
  album.
- **Two security layers**: client reads go through the Supabase JS client with
  `x-team-id` (RLS-enforced); all admin Teams CRUD goes through **Netlify
  Functions** with a signed session token in `x-admin-auth`, using the service-role key server-side to
  bypass RLS. Admin is a separate site (`admin/`) on its own origin, so the public site holds no secrets.
- **Ownership**: `x-device-token` is random per device. The database keeps only its
  hash, in `content_owners`, and checks it when a post or comment is edited or deleted.
- **Leader**: the first person to join sets the password and becomes the leader, stored in
  `team_members` by device hash. They can delete any post, change the password and hand over the role.
  `join_team`, `leave_team` and `get_current_team` keep the rule that a team with members has one leader:
  a leader who leaves picks a successor, and a team without one gives the role to the next person who
  joins or opens it. A lost device cannot be recovered, so an admin appoints a new leader.
- **Password**: only a bcrypt hash is stored. An admin can reset it but not set it. Until the leader
  chooses a new one (`password_pending`), nobody new can join. Members are never signed out.
- **Offline**: seen posts are persisted by React Query, photos by the service worker,
  and new posts wait in the outbox (`src/features/outbox`) until they are sent.
- **App updates**: the page always comes from the network, with a saved copy for offline or very slow
  networks. The copy is written by `src/lib/app-version.ts` once all of its files are saved, never by
  the service worker. The same file checks for a new version every minute and reloads when the user is idle.
