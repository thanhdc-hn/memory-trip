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
  create schema extensions; create extension pgcrypto with schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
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
let hashOfSecret: string;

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

/** Joins from a device, as the current app does. */
const enter = async (
  device: string,
  nickname: string,
  { code = 'beta', password = null as string | null, create = false } = {},
) =>
  (
    await asAnon<{ r: any }>(
      { device },
      'select join_team($1, $2, $3, $4) as r',
      [code, password, nickname, create],
    )
  )[0].r;

const currentTeam = async (caller: Caller, nickname: string | null = null) =>
  (
    await asAnon<{ r: any }>(caller, 'select get_current_team($1) as r', [
      nickname,
    ])
  )[0].r;

const joinMode = async (device: string, code = 'beta') =>
  (
    await asAnon<{ r: any }>(
      { device },
      'select find_team_by_invite_code($1) as r',
      [code],
    )
  )[0].r.join_mode;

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
  await db.exec(migration('20261229_team_leader.sql'));
  const { rows } = await db.query<{ password_hash: string }>(
    `select password_hash from teams where id = '${TEAM_A}'`,
  );
  hashOfSecret = rows[0].password_hash;
  await db.exec(migration('20261229_team_leader.sql'));
  await db.exec(migration('20261230_comment_limits.sql'));
  await db.exec(migration('20261230_comment_limits.sql'));
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    delete from posts where id <> '${LEGACY_POST}';
    delete from post_reactions; delete from post_comments;
    delete from content_owners; delete from auth_attempts;
    delete from storage.objects; delete from realtime.sent;
    delete from team_members;
    update teams set is_locked = false, close_at = null, post_limit = null,
      password_pending = false, password_hash = null;
    update teams set password_hash = '${hashOfSecret}' where id = '${TEAM_A}';
  `);
});

const lock = () => db.exec('update teams set is_locked = true');
const close = () =>
  db.exec(`update teams set close_at = now() - interval '1 hour'`);

describe('joining a team', () => {
  it('no longer lists teams or exposes ids to anonymous callers', async () => {
    await expect(
      asAnon({}, 'select * from public_team_preview'),
    ).rejects.toThrow(/does not exist/);
    expect(await asAnon({}, 'select * from teams')).toEqual([]);

    const [{ r }] = await asAnon<{ r: any }>(
      {},
      `select find_team_by_invite_code(' ALPHA ') as r`,
    );
    expect(r).toMatchObject({ name: 'Alpha', has_password: true });
    expect(JSON.stringify(r)).not.toContain(TEAM_A);
    expect(JSON.stringify(r)).not.toContain('secret');
    expect(JSON.stringify(r)).not.toContain(hashOfSecret);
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
    await enter(ALICE, 'Alice');
    await close();
    expect(await join('beta', null)).toEqual({ status: 'closed' });
    expect(await enter(ALICE, 'Alice')).toEqual({ status: 'closed' });
  });

  it('only lets members back into a locked team', async () => {
    await enter(ALICE, 'Alice');
    await lock();
    expect(await enter(BOB, 'Bob')).toEqual({ status: 'closed' });
    expect(await enter(ALICE, 'Alice')).toMatchObject({ status: 'ok' });
  });

  it('tells a locked team from a closed trip', async () => {
    const state = () => currentTeam({ team: TEAM_B });
    expect(await state()).toMatchObject({ is_locked: false, is_closed: false });
    await lock();
    expect(await state()).toMatchObject({ is_locked: true, is_closed: false });
    await close();
    expect(await state()).toMatchObject({ is_locked: true, is_closed: true });
  });

  it('throttles repeated guesses per caller', async () => {
    for (let i = 0; i < 10; i++) await join('alpha', `guess-${i}`);
    expect(await join('alpha', 'secret')).toEqual({ status: 'throttled' });
    expect((await join('alpha', 'secret', '2.2.2.2')).status).toBe('ok');
  });

  it('throttles guesses spread over many addresses', async () => {
    // A cheap hash, as checking the real one 100 times is slow by design.
    await db.exec(
      `update teams set password_hash = extensions.crypt('secret', extensions.gen_salt('bf', 4)) where id = '${TEAM_A}'`,
    );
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

describe('first person to join', () => {
  beforeEach(() =>
    db.exec(`update teams set password_pending = true where id = '${TEAM_B}'`),
  );

  it('sets the password and becomes the leader', async () => {
    expect(await joinMode(ALICE)).toBe('create');
    expect(await enter(ALICE, 'Alice')).toEqual({ status: 'setup_required' });
    expect(
      await enter(ALICE, 'Alice', { password: ' beach ', create: true }),
    ).toEqual({ status: 'ok', team_id: TEAM_B });
    expect(
      await currentTeam({ team: TEAM_B, device: ALICE }, 'Alice'),
    ).toMatchObject({
      is_leader: true,
      leader_name: 'Alice',
      has_password: true,
      password_pending: false,
    });

    expect(await joinMode(BOB)).toBe('password');
    expect(
      await enter(BOB, 'Bob', { password: 'other', create: true }),
    ).toEqual({ status: 'already_set_up' });
    expect(await enter(BOB, 'Bob')).toEqual({ status: 'wrong_password' });
    expect((await enter(BOB, 'Bob', { password: 'beach' })).status).toBe('ok');
    expect(await currentTeam(outsider, 'Bob')).toMatchObject({
      is_leader: false,
      leader_name: 'Alice',
    });
  });

  it('can leave the team without a password', async () => {
    await enter(ALICE, 'Alice', { password: '  ', create: true });
    expect(await joinMode(BOB)).toBe('open');
    expect((await enter(BOB, 'Bob')).status).toBe('ok');
  });

  it('cannot use a password that is too short or too long', async () => {
    for (const password of ['abc', 'x'.repeat(51)])
      await expect(
        enter(ALICE, 'Alice', { password, create: true }),
      ).rejects.toThrow('invalid_password');
    expect(await joinMode(ALICE)).toBe('create');
  });

  it('accepts the same accents typed on another keyboard', async () => {
    await enter(ALICE, 'Alice', {
      password: 'biển xanh'.normalize('NFD'),
      create: true,
    });
    const password = 'biển xanh'.normalize('NFC');
    expect((await enter(BOB, 'Bob', { password })).status).toBe('ok');
  });
});

describe('team leader', () => {
  const lead: Caller = { team: TEAM_B, device: ALICE };
  const member: Caller = { team: TEAM_B, device: BOB };
  const CAROL = 'c'.repeat(64);
  const DAVE = 'd'.repeat(64);
  const leaderName = async () =>
    (await currentTeam({ team: TEAM_B }))?.leader_name;
  const memberId = async (nickname: string) =>
    (
      await db.query<{ id: string }>(
        'select id from team_members where nickname = $1',
        [nickname],
      )
    ).rows[0].id;
  const leave = (caller: Caller, successor: string | null = null) =>
    asAnon(caller, 'select leave_team($1)', [successor]);
  const reset = () =>
    db.exec(
      `update teams set password_hash = null, password_pending = true where id = '${TEAM_B}'`,
    );

  beforeEach(async () => {
    await enter(ALICE, 'Alice');
    await enter(BOB, 'Bob');
  });

  it('is the first one to open a team from before leaders existed', async () => {
    expect(await currentTeam(bob)).toMatchObject({ leader_name: null });
    expect(await currentTeam(bob, 'Bob')).toMatchObject({ is_leader: true });
    expect(await currentTeam(alice, 'Alice')).toMatchObject({
      is_leader: false,
      leader_name: 'Bob',
    });
  });

  it('sees members from before the update once they open the new app', async () => {
    const names = async () =>
      (
        await asAnon<{ r: { nickname: string }[] }>(
          alice,
          'select get_team_members() as r',
        )
      )[0].r.map(({ nickname }) => nickname);
    await currentTeam(alice, 'Alice');

    // Older versions of the app do not send a nickname.
    await currentTeam(bob);
    expect(await names()).toEqual([]);
    await currentTeam(bob, 'Bob');
    expect(await names()).toEqual(['Bob']);
  });

  it('deletes any post and its photo, but edits only their own', async () => {
    const id = await addPost(member, TEAM_B);
    await db.query(
      `insert into storage.objects (bucket_id, name) values ('memory-images', $1)`,
      [`teams/${TEAM_B}/${id}.webp`],
    );
    const removePhoto = () =>
      asAnon(lead, 'delete from storage.objects returning id');
    expect(await removePhoto()).toHaveLength(0);
    await expect(
      asAnon(lead, `select update_post($1, 'new', null, null)`, [id]),
    ).rejects.toThrow('not_owner');
    await asAnon(lead, 'select delete_post($1)', [id]);
    expect(await asAnon(lead, 'select id from posts')).toHaveLength(0);
    expect(await removePhoto()).toHaveLength(1);
  });

  it('cannot touch other teams or closed trips', async () => {
    const id = await addPost(member, TEAM_B);
    const [comment] = await asAnon<{ id: string }>(
      member,
      `insert into post_comments (post_id, team_id, author_name, body) values ($1, $2, 'B', 'hi') returning id`,
      [id, TEAM_B],
    );

    await asAnon(lead, 'select delete_post($1)', [LEGACY_POST]);
    await expect(
      asAnon(alice, 'select delete_post($1)', [LEGACY_POST]),
    ).rejects.toThrow('not_owner');
    expect(await asAnon(alice, 'select id from posts')).toHaveLength(1);

    await close();
    await expect(asAnon(lead, 'select delete_post($1)', [id])).rejects.toThrow(
      'trip_closed',
    );
    await expect(
      asAnon(lead, 'select delete_comment($1)', [comment.id]),
    ).rejects.toThrow('trip_closed');
  });

  it('keeps every right while the team is locked', async () => {
    const id = await addPost(member, TEAM_B);
    await lock();
    await reset();
    await asAnon(lead, `select set_team_password('beach')`);
    expect(await currentTeam(lead)).toMatchObject({
      has_password: true,
      password_pending: false,
    });
    await asAnon(lead, 'select delete_post($1)', [id]);
    await asAnon(lead, 'select transfer_leadership($1)', [
      await memberId('Bob'),
    ]);
    expect(await leaderName()).toBe('Bob');
  });

  it('is the only one who can manage the team', async () => {
    for (const sql of [
      'select get_team_members()',
      `select set_team_password('mine')`,
      `select transfer_leadership('${await memberId('Bob')}')`,
    ])
      for (const caller of [member, { team: TEAM_B }])
        await expect(asAnon(caller, sql)).rejects.toThrow('not_leader');

    const [{ r }] = await asAnon<{ r: any[] }>(
      lead,
      'select get_team_members() as r',
    );
    expect(r).toHaveLength(1);
    expect(Object.keys(r[0]).sort()).toEqual([
      'id',
      'joined_at',
      'last_seen_at',
      'nickname',
    ]);
    await expect(asAnon(lead, 'select * from team_members')).rejects.toThrow(
      /permission denied/,
    );
  });

  it('can change the password without sending anyone away', async () => {
    await asAnon(lead, `select set_team_password('sunny')`);
    expect(await joinMode(CAROL)).toBe('password');
    expect(await joinMode(BOB)).toBe('member');
    expect((await enter(BOB, 'Bob')).status).toBe('ok');
    await asAnon(lead, `select set_team_password('')`);
    expect(await joinMode(CAROL)).toBe('open');
  });

  it('must set a new password after a reset before others can join', async () => {
    await reset();
    expect(await currentTeam(lead)).toMatchObject({ password_pending: true });
    expect(await joinMode(CAROL)).toBe('waiting');
    expect(await enter(CAROL, 'Carol')).toEqual({ status: 'password_pending' });
    expect(await enter(CAROL, 'Carol', { create: true })).toEqual({
      status: 'already_set_up',
    });
    expect((await enter(ALICE, 'Alice')).status).toBe('ok');

    await asAnon(lead, 'select set_team_password(null)');
    expect((await enter(CAROL, 'Carol')).status).toBe('ok');
  });

  it('can hand over the role', async () => {
    await asAnon(lead, 'select transfer_leadership($1)', [
      await memberId('Bob'),
    ]);
    expect(await currentTeam(lead)).toMatchObject({ is_leader: false });
    expect(await currentTeam(member)).toMatchObject({ is_leader: true });
    await expect(
      asAnon(member, 'select transfer_leadership($1)', [LEGACY_POST]),
    ).rejects.toThrow('member_left');
    expect(await leaderName()).toBe('Bob');
  });

  it('chooses a successor when leaving', async () => {
    await enter(CAROL, 'Carol');
    await leave(lead, await memberId('Carol'));
    expect(await leaderName()).toBe('Carol');
    expect(await joinMode(ALICE)).toBe('open');
  });

  it('is replaced by the longest-standing active member otherwise', async () => {
    await enter(CAROL, 'Carol');
    await enter(DAVE, 'Dave');
    await db.exec(`
      update team_members set joined_at = now() - interval '9 days',
        last_seen_at = now() - interval '8 days' where nickname = 'Bob';
      update team_members set joined_at = now() - interval '2 days' where nickname = 'Dave';
    `);
    const [{ r }] = await asAnon<{ r: { nickname: string }[] }>(
      lead,
      'select get_team_members() as r',
    );
    expect(r.map(({ nickname }) => nickname)).toEqual(['Dave', 'Carol', 'Bob']);

    // Someone who has left cannot be the successor.
    const carol = await memberId('Carol');
    await leave({ team: TEAM_B, device: CAROL });
    expect(await leaderName()).toBe('Alice');
    await leave(lead, carol);
    expect(await leaderName()).toBe('Dave');
  });

  it('is the next one to join once everybody has left', async () => {
    await asAnon(lead, `select set_team_password('sunny')`);
    await leave(member);
    await leave(lead);
    expect(await leaderName()).toBeNull();
    expect(await enter(CAROL, 'Carol')).toEqual({ status: 'wrong_password' });
    await enter(CAROL, 'Carol', { password: 'sunny' });
    expect(await leaderName()).toBe('Carol');

    await leave({ team: TEAM_B, device: CAROL });
    await reset();
    expect(await joinMode(DAVE)).toBe('create');
  });

  it('can be appointed by the server only', async () => {
    const bobId = await memberId('Bob');
    const sql = 'select assign_team_leader($1, $2)';
    await expect(asAnon(lead, sql, [TEAM_B, bobId])).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.query(sql, [TEAM_A, bobId])).rejects.toThrow('member_left');
    await db.query(sql, [TEAM_B, bobId]);
    expect(await leaderName()).toBe('Bob');
  });

  it('does not outlive a deleted team', async () => {
    const id = '44444444-4444-4444-8444-444444444444';
    await db.exec(
      `insert into teams (id, name, invite_code) values ('${id}', 'Gamma', 'gamma')`,
    );
    await enter(ALICE, 'Alice', { code: 'gamma', create: true });
    await db.exec(`delete from teams where id = '${id}'`);
    expect(await currentTeam({ team: id, device: ALICE }, 'Alice')).toBeNull();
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

  it('can still be changed while the team is locked', async () => {
    const id = await addPost(alice);
    await lock();
    await asAnon(alice, `select update_post($1, 'new', null, null)`, [id]);
    await asAnon(alice, 'select delete_post($1)', [id]);
    expect(await asAnon(alice, 'select id from posts')).toHaveLength(1);
  });

  it('become read-only once the trip is closed', async () => {
    const id = await addPost(alice);
    await close();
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

  it('lets the leader delete any comment, but nothing else with it', async () => {
    const id = await comment(alice, LEGACY_POST);
    const post = await addPost(alice);
    await currentTeam(bob, 'Bob');
    await asAnon(bob, 'select delete_comment($1)', [id]);
    expect(await asAnon(alice, 'select * from post_comments')).toEqual([]);

    await asAnon(bob, 'select delete_comment($1)', [post]);
    await asAnon(alice, `select update_post($1, 'mine', null, null)`, [post]);

    // Leading one team gives no rights in another.
    const other = await comment(alice, LEGACY_POST);
    await enter(BOB, 'Bob');
    await asAnon({ team: TEAM_B, device: BOB }, 'select delete_comment($1)', [
      other,
    ]);
    expect(await asAnon(alice, 'select * from post_comments')).toHaveLength(1);
  });

  describe('limits', () => {
    const fill = (count: number, age: string) =>
      db.exec(`
        alter table post_comments disable trigger comments_enforce_rules;
        insert into post_comments (post_id, team_id, author_name, body, created_at)
          select '${LEGACY_POST}', '${TEAM_A}', 'A', 'x', now() - interval '${age}'
          from generate_series(1, ${count});
        insert into content_owners (content_id, team_id, owner_hash)
          select id, team_id, 'other' from post_comments on conflict do nothing;
        alter table post_comments enable trigger comments_enforce_rules;`);

    it('stops a device after 10 comments a minute', async () => {
      for (let i = 0; i < 10; i++) await comment(alice, LEGACY_POST);
      await expect(comment(alice, LEGACY_POST)).rejects.toThrow(
        'comments_too_fast',
      );
      await comment(bob, LEGACY_POST);
      await db.exec(
        `update post_comments set created_at = now() - interval '2 minutes'`,
      );
      await comment(alice, LEGACY_POST);
    });

    it('counts comments sent in one request or with an old date', async () => {
      const send = (count: number) =>
        asAnon(
          alice,
          `insert into post_comments (post_id, team_id, author_name, body, created_at)
           select $1, $2, 'A', 'x', '2020-01-01' from generate_series(1, $3::int)`,
          [LEGACY_POST, TEAM_A, count],
        );
      await expect(send(11)).rejects.toThrow('comments_too_fast');
      await send(10);
      await expect(send(1)).rejects.toThrow('comments_too_fast');
    });

    it('stops a team after 60 comments a minute from any device', async () => {
      await fill(59, '10 seconds');
      await comment(alice, LEGACY_POST);
      await expect(comment(bob, LEGACY_POST)).rejects.toThrow(
        'comments_too_fast',
      );
    });

    it('takes up to 200 comments on a memory', async () => {
      await fill(199, '1 day');
      const id = await comment(alice, LEGACY_POST);
      await expect(comment(bob, LEGACY_POST)).rejects.toThrow('comments_full');
      await asAnon(alice, 'select delete_comment($1)', [id]);
      await comment(bob, LEGACY_POST);
    });

    it('needs a device token', async () => {
      await expect(comment({ team: TEAM_A }, LEGACY_POST)).rejects.toThrow(
        'device_required',
      );
    });
  });

  it('allows comments in locked teams, but not on closed trips', async () => {
    await lock();
    const id = await comment(alice, LEGACY_POST);
    await asAnon(alice, 'select delete_comment($1)', [id]);
    await close();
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
    `select store_team_password('${TEAM_A}', 'mine')`,
    `select register_member('${TEAM_A}', 'x')`,
    `select * from list_successors('${TEAM_A}')`,
  ])('denies anon: %s', async (sql) => {
    await expect(asAnon(alice, sql)).rejects.toThrow(/permission denied/);
  });
});
