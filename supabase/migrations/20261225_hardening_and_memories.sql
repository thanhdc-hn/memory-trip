-- Hardens access rules and adds: post editing/deletion, comments, photo date,
-- location and realtime broadcasts. Safe to run more than once.

-- =========================================================
-- REQUEST HELPERS
-- =========================================================

create or replace function request_header(p_name text)
    returns text
    language sql
    stable
    set search_path = ''
as
$$
select nullif(current_setting('request.headers', true), '')::json ->> p_name;
$$;

create or replace function request_team_id()
    returns uuid
    language sql
    stable
    set search_path = ''
as
$$
select case
           when public.request_header('x-team-id') ~*
                '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
               then public.request_header('x-team-id')::uuid
           end;
$$;

-- Hash of the caller's secret device token, used to prove content ownership.
create or replace function request_owner_hash()
    returns text
    language sql
    stable
    set search_path = ''
as
$$
select case
           when length(public.request_header('x-device-token')) >= 32
               then encode(sha256(convert_to(public.request_header('x-device-token'), 'UTF8')), 'hex')
           end;
$$;

-- =========================================================
-- TABLES
-- =========================================================

alter table posts
    add column if not exists taken_at timestamptz;
alter table posts
    add column if not exists location text;

update posts
set taken_at = coalesce(created_at, now())
where taken_at is null;

alter table posts
    alter column taken_at set default now(),
    alter column taken_at set not null;

alter table posts
    drop constraint if exists posts_text_length;
alter table posts
    add constraint posts_text_length check (
        char_length(coalesce(caption, '')) <= 300
            and char_length(coalesce(location, '')) <= 80
        ) not valid;

create index if not exists idx_posts_team_created
    on posts (team_id, created_at desc, id desc);
create index if not exists idx_posts_team_taken
    on posts (team_id, taken_at desc, id desc);

create table if not exists post_comments
(
    id          uuid primary key     default gen_random_uuid(),
    post_id     uuid        not null references posts (id) on delete cascade,
    team_id     uuid        not null references teams (id) on delete cascade,
    author_name text        not null check (char_length(author_name) between 1 and 50),
    body        text        not null check (char_length(trim(body)) between 1 and 300),
    created_at  timestamptz not null default now()
);

create index if not exists idx_post_comments_post
    on post_comments (post_id, created_at);

-- Who created a post or comment. Kept apart from the content so members never
-- see the hashes. Not tied to posts, so the photo can be removed after its post.
create table if not exists content_owners
(
    content_id uuid primary key,
    team_id    uuid not null references teams (id) on delete cascade,
    owner_hash text not null
);

create table if not exists auth_attempts
(
    id           bigint generated always as identity primary key,
    scope        text        not null,
    client_key   text        not null,
    attempted_at timestamptz not null default now()
);

create index if not exists idx_auth_attempts_lookup
    on auth_attempts (scope, attempted_at);

alter table post_comments enable row level security;
alter table content_owners enable row level security;
alter table auth_attempts enable row level security;

revoke all on content_owners, auth_attempts from anon, authenticated;

-- =========================================================
-- TEAM STATE
-- =========================================================

create or replace function is_team_open(p_team_id uuid)
    returns boolean
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select exists (select 1
               from public.teams t
               where t.id = p_team_id
                 and not t.is_locked
                 and (t.close_at is null or t.close_at > now()));
$$;

create or replace function can_post_to_team(p_team_id uuid)
    returns boolean
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select public.is_team_open(p_team_id)
           and exists (select 1
                       from public.teams t
                       where t.id = p_team_id
                         and (t.post_limit is null
                           or t.post_limit > (select count(*)
                                              from public.posts p
                                              where p.team_id = t.id)));
$$;

create or replace function enforce_post_rules()
    returns trigger
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    -- Lock the team row so parallel uploads cannot slip past the limit.
    perform 1 from public.teams where id = new.team_id for no key update;

    if not public.is_team_open(new.team_id) then
        raise exception 'trip_closed';
    end if;
    if not public.can_post_to_team(new.team_id) then
        raise exception 'trip_full';
    end if;
    return new;
end;
$$;

drop trigger if exists posts_enforce_rules on posts;
create trigger posts_enforce_rules
    before insert
    on posts
    for each row
execute function enforce_post_rules();

create or replace function record_content_owner()
    returns trigger
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    if public.request_owner_hash() is not null then
        insert into public.content_owners (content_id, team_id, owner_hash)
        values (new.id, new.team_id, public.request_owner_hash())
        on conflict (content_id) do nothing;
    end if;
    return new;
end;
$$;

drop trigger if exists posts_record_owner on posts;
create trigger posts_record_owner
    after insert
    on posts
    for each row
execute function record_content_owner();

drop trigger if exists comments_record_owner on post_comments;
create trigger comments_record_owner
    after insert
    on post_comments
    for each row
execute function record_content_owner();

-- =========================================================
-- JOINING A TEAM
-- The team id acts as the access key, so it is only handed out by join_team.
-- =========================================================

drop policy if exists "public insert posts" on posts;
revoke all on public_team_preview from anon, authenticated;
drop function if exists verify_team_password(uuid, text);

-- Returns false when the caller has used up its attempts.
create or replace function register_auth_attempt(p_scope text, p_client_key text)
    returns boolean
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_client int;
    v_total  int;
begin
    delete from public.auth_attempts where attempted_at < now() - interval '1 day';

    -- The per-scope cap covers callers that rotate or spoof their address.
    select count(*) filter (where client_key = p_client_key), count(*)
    into v_client, v_total
    from public.auth_attempts
    where scope = p_scope
      and attempted_at > now() - interval '10 minutes';

    if v_client >= 10 or v_total >= 100 then
        return false;
    end if;

    insert into public.auth_attempts (scope, client_key) values (p_scope, p_client_key);
    return true;
end;
$$;

create or replace function team_summary(t teams)
    returns json
    language sql
    stable
    set search_path = ''
as
$$
select json_build_object(
               'name', t.name,
               'invite_code', t.invite_code,
               'is_locked', t.is_locked or (t.close_at is not null and t.close_at <= now()),
               'has_password', nullif(trim(t.invite_password), '') is not null,
               'close_at', t.close_at,
               'post_limit', t.post_limit
       );
$$;

create or replace function find_team_by_invite_code(p_invite_code text)
    returns json
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select public.team_summary(t)
from public.teams t
where t.invite_code = lower(trim(p_invite_code));
$$;

create or replace function join_team(p_invite_code text, p_password text default null)
    returns json
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_team     public.teams;
    v_password text;
    v_client   text;
begin
    select * into v_team from public.teams where invite_code = lower(trim(p_invite_code));

    if not found then
        return json_build_object('status', 'not_found');
    end if;
    if not public.is_team_open(v_team.id) then
        return json_build_object('status', 'closed');
    end if;

    v_password := nullif(trim(v_team.invite_password), '');
    if v_password is not null then
        v_client := coalesce(
                public.request_header('cf-connecting-ip'),
                public.request_header('x-forwarded-for'),
                'unknown');
        if not public.register_auth_attempt('team:' || v_team.id, v_client) then
            return json_build_object('status', 'throttled');
        end if;
        if p_password is null or trim(p_password) <> v_password then
            return json_build_object('status', 'wrong_password');
        end if;
        -- A correct password should not count against the group.
        delete
        from public.auth_attempts
        where scope = 'team:' || v_team.id
          and client_key = v_client;
    end if;

    return json_build_object('status', 'ok', 'team_id', v_team.id);
end;
$$;

-- For members who already hold the team id.
create or replace function get_current_team()
    returns json
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select (public.team_summary(t)::jsonb || jsonb_build_object('id', t.id))::json
from public.teams t
where t.id = public.request_team_id();
$$;

create or replace function get_team_stats(p_team_id uuid)
    returns json
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select json_build_object(
               'memory_count', count(*),
               'member_count', count(distinct author_name),
               'first_memory_at', min(taken_at),
               'last_memory_at', max(taken_at)
       )
from public.posts
where team_id = p_team_id;
$$;

-- =========================================================
-- POSTS
-- =========================================================

drop policy if exists "public read posts" on posts;
create policy "public read posts"
    on posts
    for select
    to anon
    using (team_id = (select request_team_id()));

create policy "public insert posts"
    on posts
    for insert
    to anon
    with check (team_id = (select request_team_id()));

revoke update, delete on posts from anon, authenticated;

create or replace function owns_content(p_content_id uuid)
    returns boolean
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select exists (select 1
               from public.content_owners o
               where o.content_id = p_content_id
                 and o.team_id = public.request_team_id()
                 and o.owner_hash = public.request_owner_hash());
$$;

create or replace function get_my_content_ids()
    returns uuid[]
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select coalesce(array_agg(content_id), '{}')
from public.content_owners
where team_id = public.request_team_id()
  and owner_hash = public.request_owner_hash();
$$;

create or replace function assert_can_modify(p_content_id uuid)
    returns void
    language plpgsql
    stable
    security definer
    set search_path = ''
as
$$
begin
    if not public.owns_content(p_content_id) then
        raise exception 'not_owner';
    end if;
    if not public.is_team_open(public.request_team_id()) then
        raise exception 'trip_closed';
    end if;
end;
$$;

create or replace function update_post(
    p_post_id uuid,
    p_caption text,
    p_location text,
    p_taken_at timestamptz
)
    returns posts
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_post public.posts;
begin
    perform public.assert_can_modify(p_post_id);

    update public.posts
    set caption  = nullif(trim(p_caption), ''),
        location = nullif(trim(p_location), ''),
        taken_at = coalesce(p_taken_at, taken_at)
    where id = p_post_id
    returning * into v_post;

    if v_post.caption is null and v_post.image_path is null then
        raise exception 'empty_post';
    end if;
    return v_post;
end;
$$;

create or replace function delete_post(p_post_id uuid)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    perform public.assert_can_modify(p_post_id);
    delete from public.posts where id = p_post_id;
end;
$$;

-- =========================================================
-- REACTIONS
-- =========================================================

drop policy if exists "read reactions" on post_reactions;
drop policy if exists "insert reactions" on post_reactions;
drop policy if exists "delete reactions" on post_reactions;
-- Left over from an early version; it let anyone delete any heart.
drop policy if exists "delete own reaction" on post_reactions;

create policy "read reactions"
    on post_reactions
    for select
    to anon
    using (team_id = (select request_team_id()));

create policy "insert reactions"
    on post_reactions
    for insert
    to anon
    with check (
    team_id = (select request_team_id())
        and exists (select 1
                    from posts p
                    where p.id = post_reactions.post_id
                      and p.team_id = post_reactions.team_id)
    );

create policy "delete reactions"
    on post_reactions
    for delete
    to anon
    using (team_id = (select request_team_id()));

grant select, insert, delete on post_reactions to anon;

-- =========================================================
-- COMMENTS
-- =========================================================

drop policy if exists "read comments" on post_comments;
create policy "read comments"
    on post_comments
    for select
    to anon
    using (team_id = (select request_team_id()));

drop policy if exists "insert comments" on post_comments;
create policy "insert comments"
    on post_comments
    for insert
    to anon
    with check (
    team_id = (select request_team_id())
        and is_team_open(team_id)
        and exists (select 1
                    from posts p
                    where p.id = post_comments.post_id
                      and p.team_id = post_comments.team_id)
    );

revoke all on post_comments from anon, authenticated;
grant select, insert on post_comments to anon;

create or replace function delete_comment(p_comment_id uuid)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    perform public.assert_can_modify(p_comment_id);
    delete from public.post_comments where id = p_comment_id;
    delete from public.content_owners where content_id = p_comment_id;
end;
$$;

-- Heart and comment totals for many posts in one call. Runs with the caller's
-- rights, so RLS still limits it to the current team.
create or replace function get_posts_engagement(p_post_ids uuid[], p_user_id text)
    returns table
            (
                post_id       uuid,
                heart_count   bigint,
                has_hearted   boolean,
                comment_count bigint
            )
    language sql
    stable
    set search_path = ''
as
$$
select p.id,
       (select count(*) from public.post_reactions r where r.post_id = p.id),
       exists (select 1
               from public.post_reactions r
               where r.post_id = p.id
                 and r.user_id = p_user_id),
       (select count(*) from public.post_comments c where c.post_id = p.id)
from public.posts p
where p.id = any (p_post_ids);
$$;

-- =========================================================
-- STORAGE
-- Photos live at teams/{team_id}/{post_id}.webp
-- =========================================================

create or replace function is_own_team_image(p_name text)
    returns boolean
    language sql
    stable
    set search_path = ''
as
$$
select split_part(p_name, '/', 1) = 'teams'
           and split_part(p_name, '/', 2) = public.request_team_id()::text;
$$;

-- Only photos whose post is already gone, so live posts never lose their image.
create or replace function can_delete_image(p_name text)
    returns boolean
    language plpgsql
    stable
    security definer
    set search_path = ''
as
$$
declare
    v_post_id text := split_part(split_part(p_name, '/', 3), '.', 1);
begin
    if v_post_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        return false;
    end if;
    return public.is_own_team_image(p_name)
        and public.owns_content(v_post_id::uuid)
        and not exists (select 1 from public.posts where id = v_post_id::uuid);
end;
$$;

update storage.buckets
set public = false
where id = 'memory-images';

drop policy if exists "public read" on storage.objects;
drop policy if exists "public upload" on storage.objects;
drop policy if exists "team members can read images" on storage.objects;
drop policy if exists "owners can delete images" on storage.objects;

create policy "public upload"
    on storage.objects
    for insert
    to anon
    with check (
    bucket_id = 'memory-images'
        and public.is_own_team_image(name)
        and public.can_post_to_team((select public.request_team_id()))
    );

create policy "team members can read images"
    on storage.objects
    for select
    to anon
    using (bucket_id = 'memory-images' and public.is_own_team_image(name));

create policy "owners can delete images"
    on storage.objects
    for delete
    to anon
    using (bucket_id = 'memory-images' and public.can_delete_image(name));

-- =========================================================
-- REALTIME
-- postgres_changes cannot see request headers, so its RLS check always fails.
-- Broadcast ids only; clients fetch the content through RLS.
-- =========================================================

create or replace function broadcast_team_change()
    returns trigger
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_row jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
    perform realtime.send(
            jsonb_build_object(
                    'table', tg_table_name,
                    'op', tg_op,
                    'post_id', coalesce(v_row ->> 'post_id', v_row ->> 'id')
            ),
            'change',
            'timeline:' || (v_row ->> 'team_id'),
            false
            );
    return null;
exception
    -- A realtime outage must never block saving a memory.
    when others then
        return null;
end;
$$;

drop trigger if exists posts_broadcast on posts;
create trigger posts_broadcast
    after insert or update or delete
    on posts
    for each row
execute function broadcast_team_change();

drop trigger if exists reactions_broadcast on post_reactions;
create trigger reactions_broadcast
    after insert or delete
    on post_reactions
    for each row
execute function broadcast_team_change();

drop trigger if exists comments_broadcast on post_comments;
create trigger comments_broadcast
    after insert or delete
    on post_comments
    for each row
execute function broadcast_team_change();

do
$$
    begin
        if exists (select 1
                   from pg_publication_tables
                   where pubname = 'supabase_realtime'
                     and schemaname = 'public'
                     and tablename = 'posts') then
            alter publication supabase_realtime drop table public.posts;
        end if;
    end
$$;

-- =========================================================
-- FUNCTION GRANTS
-- Functions are executable by everyone by default, so close them first.
-- =========================================================

alter function get_storage_usage() set search_path = '';

revoke execute on function
    register_auth_attempt(text, text),
    get_storage_usage(),
    team_summary(teams),
    assert_can_modify(uuid),
    enforce_post_rules(),
    record_content_owner(),
    broadcast_team_change()
    from public, anon, authenticated;

grant execute on function
    register_auth_attempt(text, text),
    get_storage_usage()
    to service_role;

grant execute on function
    request_header(text),
    request_team_id(),
    request_owner_hash(),
    is_team_open(uuid),
    can_post_to_team(uuid),
    owns_content(uuid),
    is_own_team_image(text),
    can_delete_image(text),
    find_team_by_invite_code(text),
    join_team(text, text),
    get_current_team(),
    get_team_stats(uuid),
    get_my_content_ids(),
    update_post(uuid, text, text, timestamptz),
    delete_post(uuid),
    delete_comment(uuid),
    get_posts_engagement(uuid[], text)
    to anon;
