// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

const migration = (name: string) =>
  readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');

// Minimal stand-in for what a Supabase project provides out of the box,
// including its permissive default grants.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role bypassrls;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create schema realtime;
  create table realtime.sent (payload jsonb, event text, topic text, private boolean);
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
    returns void language sql as $$ insert into realtime.sent values ($1, $2, $3, $4) $$;
  create publication supabase_realtime;
`;

const TEAM_A = '11111111-1111-4111-8111-111111111111';
const TEAM_B = '22222222-2222-4222-8222-222222222222';
const LEGACY_POST = '33333333-3333-4333-8333-333333333333';
const ALICE = 'a'.repeat(64);
const BOB = 'b'.repeat(64);

let db: PGlite;

interface Caller {
  team?: string;
  device?: string;
  ip?: string;
}

/** Runs one statement the way PostgREST does for an anonymous request. */
async function asAnon<T = any>(
  caller: Caller,
  sql: string,
  params: any[] = [],
) {
  const headers = JSON.stringify({
    ...(caller.team && { 'x-team-id': caller.team }),
    ...(caller.device && { 'x-device-token': caller.device }),
    'cf-connecting-ip': caller.ip ?? '1.1.1.1',
  });
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.headers', $1, true)`, [headers]);
    await tx.exec('set local role anon');
    return (await tx.query<T>(sql, params)).rows;
  });
}

const alice: Caller = { team: TEAM_A, device: ALICE };
const bob: Caller = { team: TEAM_A, device: BOB };
const outsider: Caller = { team: TEAM_B, device: BOB };

async function addPost(caller: Caller, team = TEAM_A, caption = 'hi') {
  const [row] = await asAnon<{ id: string }>(
    caller,
    'insert into posts (team_id, author_name, caption) values ($1, $2, $3) returning id',
    [team, 'Someone', caption],
  );
  return row.id;
}

const join = async (code: string, password: string | null, ip?: string) =>
  (
    await asAnon<{ r: any }>({ ip }, 'select join_team($1, $2) as r', [
      code,
      password,
    ])
  )[0].r;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);
  await db.exec(migration('20260603_schema.sql'));
  // Data that existed before the upgrade.
  await db.exec(`
    insert into teams (id, name, invite_code, invite_password) values
      ('${TEAM_A}', 'Alpha', 'alpha', 'secret'), ('${TEAM_B}', 'Beta', 'beta', null);
    insert into posts (id, team_id, author_name, caption, created_at)
      values ('${LEGACY_POST}', '${TEAM_A}', 'Old', 'legacy', '2026-06-10T08:00:00Z');
  `);
  await db.exec(migration('20261225_hardening_and_memories.sql'));
  // Re-running must not fail.
  await db.exec(migration('20261225_hardening_and_memories.sql'));
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    delete from posts where id <> '${LEGACY_POST}';
    delete from post_reactions; delete from post_comments;
    delete from content_owners; delete from auth_attempts;
    delete from storage.objects; delete from realtime.sent;
    update teams set is_locked = false, close_at = null, post_limit = null;
  `);
});

describe('joining a team', () => {
  it('no longer lists teams or exposes ids to anonymous callers', async () => {
    await expect(
      asAnon({}, 'select * from public_team_preview'),
    ).rejects.toThrow(/permission denied/);
    expect(await asAnon({}, 'select * from teams')).toEqual([]);

    const [{ r }] = await asAnon<{ r: any }>(
      {},
      `select find_team_by_invite_code(' ALPHA ') as r`,
    );
    expect(r).toMatchObject({ name: 'Alpha', has_password: true });
    expect(JSON.stringify(r)).not.toContain(TEAM_A);
    expect(JSON.stringify(r)).not.toContain('secret');
  });

  it('hands out the team id only for the right password', async () => {
    expect(await join('alpha', null)).toEqual({ status: 'wrong_password' });
    expect(await join('alpha', 'nope')).toEqual({ status: 'wrong_password' });
    expect(await join('alpha', 'secret')).toEqual({
      status: 'ok',
      team_id: TEAM_A,
    });
    expect(await join('beta', null)).toEqual({ status: 'ok', team_id: TEAM_B });
    expect(await join('missing', null)).toEqual({ status: 'not_found' });
  });

  it('refuses closed trips', async () => {
    await db.exec(`update teams set close_at = now() - interval '1 hour'`);
    expect(await join('beta', null)).toEqual({ status: 'closed' });
  });

  it('throttles repeated guesses per caller', async () => {
    for (let i = 0; i < 10; i++) await join('alpha', `guess-${i}`);
    expect(await join('alpha', 'secret')).toEqual({ status: 'throttled' });
    expect((await join('alpha', 'secret', '2.2.2.2')).status).toBe('ok');
  });

  it('throttles guesses spread over many addresses', async () => {
    for (let i = 0; i < 100; i++) await join('alpha', 'x', `10.0.0.${i}`);
    expect((await join('alpha', 'secret', '9.9.9.9')).status).toBe('throttled');
  });

  it('returns the current team only for a known id', async () => {
    const current = (caller: Caller) =>
      asAnon<{ r: any }>(caller, 'select get_current_team() as r');
    expect((await current(alice))[0].r).toMatchObject({
      id: TEAM_A,
      name: 'Alpha',
    });
    expect((await current({}))[0]?.r ?? null).toBeNull();
    expect((await current({ team: 'not-a-uuid' }))[0]?.r ?? null).toBeNull();
  });
});

describe('posts', () => {
  it('keeps the original date for existing posts', async () => {
    const [post] = await asAnon<{ taken_at: Date }>(
      alice,
      'select taken_at from posts where id = $1',
      [LEGACY_POST],
    );
    expect(post.taken_at.toISOString()).toBe('2026-06-10T08:00:00.000Z');
  });

  it('are visible and writable only inside the team', async () => {
    await addPost(alice);
    expect(await asAnon(alice, 'select id from posts')).toHaveLength(2);
    expect(await asAnon(outsider, 'select id from posts')).toHaveLength(0);
    expect(await asAnon({}, 'select id from posts')).toHaveLength(0);
    await expect(addPost(outsider, TEAM_A)).rejects.toThrow(
      /row-level security/,
    );
  });

  it('enforces the post limit and closure on the server', async () => {
    await db.exec(`update teams set post_limit = 2`);
    await addPost(alice);
    await expect(addPost(alice)).rejects.toThrow('trip_full');
    await db.exec(`update teams set post_limit = null, is_locked = true`);
    await expect(addPost(alice)).rejects.toThrow('trip_closed');
  });

  it('can be edited and deleted only by their author', async () => {
    const id = await addPost(alice);
    const edit = (caller: Caller) =>
      asAnon<any>(
        caller,
        `select * from update_post($1, 'new', 'Hội An', '2026-08-01T00:00:00Z')`,
        [id],
      );
    await expect(edit(bob)).rejects.toThrow('not_owner');
    await expect(edit({ team: TEAM_A })).rejects.toThrow('not_owner');
    await expect(edit({ team: TEAM_B, device: ALICE })).rejects.toThrow(
      'not_owner',
    );
    expect((await edit(alice))[0]).toMatchObject({
      caption: 'new',
      location: 'Hội An',
    });

    await expect(
      asAnon(alice, `select update_post($1, ' ', null, null)`, [id]),
    ).rejects.toThrow('empty_post');
    await expect(
      asAnon(alice, 'delete from posts where id = $1', [id]),
    ).rejects.toThrow(/permission denied/);

    await expect(asAnon(bob, 'select delete_post($1)', [id])).rejects.toThrow(
      'not_owner',
    );
    await asAnon(alice, 'select delete_post($1)', [id]);
    expect(await asAnon(alice, 'select id from posts')).toHaveLength(1);
  });

  it('become read-only once the trip is closed', async () => {
    const id = await addPost(alice);
    await db.exec('update teams set is_locked = true');
    await expect(asAnon(alice, 'select delete_post($1)', [id])).rejects.toThrow(
      'trip_closed',
    );
  });

  it('reveals only the caller’s own ids, never the owner hashes', async () => {
    const id = await addPost(alice);
    const mine = (caller: Caller) =>
      asAnon<{ ids: string[] }>(caller, 'select get_my_content_ids() as ids');
    expect((await mine(alice))[0].ids).toEqual([id]);
    expect((await mine(bob))[0].ids).toEqual([]);
    await expect(asAnon(alice, 'select * from content_owners')).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe('reactions and comments', () => {
  const heart = (caller: Caller, postId: string, team = TEAM_A) =>
    asAnon(
      caller,
      `insert into post_reactions (post_id, team_id, user_id) values ($1, $2, 'u1')`,
      [postId, team],
    );
  const comment = async (caller: Caller, postId: string, team = TEAM_A) =>
    (
      await asAnon<{ id: string }>(
        caller,
        `insert into post_comments (post_id, team_id, author_name, body) values ($1, $2, 'A', 'nice') returning id`,
        [postId, team],
      )
    )[0].id;

  it('cannot be read, added or removed from outside the team', async () => {
    await heart(alice, LEGACY_POST);
    await comment(alice, LEGACY_POST);
    expect(await asAnon(outsider, 'select * from post_reactions')).toEqual([]);
    expect(await asAnon(outsider, 'select * from post_comments')).toEqual([]);
    await asAnon(outsider, 'delete from post_reactions');
    expect(await asAnon(alice, 'select * from post_reactions')).toHaveLength(1);
    // Claiming its own team while pointing at another team's post.
    await expect(heart(outsider, LEGACY_POST, TEAM_B)).rejects.toThrow(
      /row-level security/,
    );
    await expect(comment(outsider, LEGACY_POST, TEAM_B)).rejects.toThrow(
      /row-level security/,
    );
  });

  it('lets only the author delete a comment', async () => {
    const id = await comment(alice, LEGACY_POST);
    await expect(
      asAnon(bob, 'select delete_comment($1)', [id]),
    ).rejects.toThrow('not_owner');
    await asAnon(alice, 'select delete_comment($1)', [id]);
    expect(await asAnon(alice, 'select * from post_comments')).toEqual([]);
  });

  it('blocks comments on closed trips', async () => {
    await db.exec('update teams set is_locked = true');
    await expect(comment(alice, LEGACY_POST)).rejects.toThrow(
      /row-level security/,
    );
  });

  it('counts hearts and comments in one call, scoped to the team', async () => {
    const id = await addPost(alice);
    await heart(alice, LEGACY_POST);
    await comment(alice, LEGACY_POST);
    await comment(bob, LEGACY_POST);
    const stats = (caller: Caller, user: string) =>
      asAnon<any>(caller, 'select * from get_posts_engagement($1, $2)', [
        [LEGACY_POST, id],
        user,
      ]);
    const rows = await stats(alice, 'u1');
    expect(rows.find((r) => r.post_id === LEGACY_POST)).toMatchObject({
      heart_count: 1,
      has_hearted: true,
      comment_count: 2,
    });
    expect(rows.find((r) => r.post_id === id)).toMatchObject({
      heart_count: 0,
      has_hearted: false,
      comment_count: 0,
    });
    expect(await stats(outsider, 'u1')).toEqual([]);
  });
});

describe('photo storage', () => {
  const upload = (caller: Caller, name: string) =>
    asAnon(
      caller,
      `insert into storage.objects (bucket_id, name) values ('memory-images', $1)`,
      [name],
    );
  const list = (caller: Caller) =>
    asAnon(caller, 'select name from storage.objects');

  it('accepts the path the app uses and hides it from other teams', async () => {
    await upload(alice, `teams/${TEAM_A}/${LEGACY_POST}.webp`);
    expect(await list(bob)).toHaveLength(1);
    expect(await list(outsider)).toHaveLength(0);
    await expect(upload(outsider, `teams/${TEAM_A}/x.webp`)).rejects.toThrow(
      /row-level security/,
    );
  });

  it('rejects uploads to closed or full trips', async () => {
    await db.exec('update teams set post_limit = 1');
    await expect(upload(alice, `teams/${TEAM_A}/x.webp`)).rejects.toThrow(
      /row-level security/,
    );
  });

  it('lets the author remove a photo only after its post is deleted', async () => {
    const id = await addPost(alice);
    await upload(alice, `teams/${TEAM_A}/${id}.webp`);
    const remove = (caller: Caller) =>
      asAnon(caller, 'delete from storage.objects returning id');
    expect(await remove(alice)).toHaveLength(0);
    await asAnon(alice, 'select delete_post($1)', [id]);
    expect(await remove(bob)).toHaveLength(0);
    expect(await remove(alice)).toHaveLength(1);
  });
});

describe('realtime', () => {
  it('broadcasts ids only, on the team topic', async () => {
    const id = await addPost(alice, TEAM_A, 'private words');
    await asAnon(alice, 'select delete_post($1)', [id]);
    const { rows } = await db.query<any>('select * from realtime.sent');
    expect(rows).toEqual(
      ['INSERT', 'DELETE'].map((op) => ({
        payload: { table: 'posts', op, post_id: id },
        event: 'change',
        topic: `timeline:${TEAM_A}`,
        private: false,
      })),
    );
  });

  it('still saves the post when realtime is broken', async () => {
    await db.exec('alter table realtime.sent rename to sent_off');
    try {
      await expect(addPost(alice)).resolves.toBeTruthy();
    } finally {
      await db.exec('alter table realtime.sent_off rename to sent');
    }
  });
});

describe('internal functions', () => {
  it.each([
    `select register_auth_attempt('admin', 'x')`,
    'select get_storage_usage()',
  ])('denies anon: %s', async (sql) => {
    await expect(asAnon(alice, sql)).rejects.toThrow(/permission denied/);
  });
});
