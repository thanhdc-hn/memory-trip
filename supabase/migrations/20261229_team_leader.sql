-- The first person to join a team sets its password and leads it. Adds members,
-- the leader role and hashed passwords. Safe to run more than once.

-- =========================================================
-- TABLES
-- =========================================================

-- Nothing reads it since join_team exists, and it blocks dropping the column.
drop view if exists public_team_preview;

-- Same text typed on different keyboards must give the same password.
create or replace function clean_password(p_password text)
    returns text
    language sql
    immutable
    set search_path = ''
as
$$
select nullif(normalize(trim(p_password), nfc), '');
$$;

alter table teams
    add column if not exists password_hash text;
-- True until the leader, or the first person to join, chooses a password.
alter table teams
    add column if not exists password_pending boolean not null default true;

do
$$
    begin
        if exists (select 1
                   from information_schema.columns
                   where table_schema = 'public'
                     and table_name = 'teams'
                     and column_name = 'invite_password') then
            update public.teams
            set password_pending = false,
                password_hash    = extensions.crypt(
                        public.clean_password(invite_password),
                        extensions.gen_salt('bf', 10));
            alter table public.teams drop column invite_password;
        end if;
    end
$$;

create table if not exists team_members
(
    id           uuid primary key     default gen_random_uuid(),
    team_id      uuid        not null references teams (id) on delete cascade,
    device_hash  text        not null,
    nickname     text        not null check (char_length(nickname) between 1 and 50),
    is_leader    boolean     not null default false,
    joined_at    timestamptz not null default now(),
    last_seen_at timestamptz not null default now(),
    unique (team_id, device_hash)
);

create unique index if not exists idx_team_members_one_leader
    on team_members (team_id) where is_leader;

alter table team_members enable row level security;
revoke all on team_members from anon, authenticated;
grant select, insert, update, delete on team_members to service_role;

-- =========================================================
-- TEAM STATE
-- A locked team only refuses new posts and new members, see is_team_open.
-- A trip past its closing date is read-only.
-- =========================================================

create or replace function is_trip_closed(p_team_id uuid)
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
                 and t.close_at <= now());
$$;

-- =========================================================
-- MEMBERS AND LEADER
-- =========================================================

create or replace function is_team_leader()
    returns boolean
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select exists (select 1
               from public.team_members m
               where m.team_id = public.request_team_id()
                 and m.device_hash = public.request_owner_hash()
                 and m.is_leader);
$$;

create or replace function assert_team_leader()
    returns void
    language plpgsql
    stable
    security definer
    set search_path = ''
as
$$
begin
    if not public.is_team_leader() then
        raise exception 'not_leader';
    end if;
end;
$$;

-- Records the caller as a member. A team without a leader gets one here.
-- The caller must hold the lock on the team row.
create or replace function register_member(p_team_id uuid, p_nickname text)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_nickname text := nullif(left(trim(p_nickname), 50), '');
    v_member   uuid;
begin
    if v_nickname is null or public.request_owner_hash() is null then
        return;
    end if;

    insert into public.team_members as m (team_id, device_hash, nickname)
    values (p_team_id, public.request_owner_hash(), v_nickname)
    on conflict (team_id, device_hash)
        do update set nickname = excluded.nickname, last_seen_at = now()
    returning m.id into v_member;

    update public.team_members
    set is_leader = true
    where id = v_member
      and not exists (select 1
                      from public.team_members
                      where team_id = p_team_id
                        and is_leader);
end;
$$;

-- Everyone but the leader, best successor first: the longest-standing member
-- seen in the last week, then whoever was seen last.
create or replace function list_successors(p_team_id uuid)
    returns setof team_members
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select m.*
from public.team_members m
         cross join lateral (select m.last_seen_at > now() - interval '7 days' as recent) s
where m.team_id = p_team_id
  and not m.is_leader
order by s.recent desc,
         case when s.recent then m.joined_at end,
         m.last_seen_at desc,
         m.id;
$$;

create or replace function assign_team_leader(p_team_id uuid, p_member_id uuid)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    perform 1 from public.teams where id = p_team_id for no key update;

    if not exists (select 1
                   from public.team_members
                   where id = p_member_id
                     and team_id = p_team_id) then
        raise exception 'member_left';
    end if;

    update public.team_members
    set is_leader = false
    where team_id = p_team_id
      and is_leader
      and id <> p_member_id;
    update public.team_members set is_leader = true where id = p_member_id;
end;
$$;

create or replace function get_team_members()
    returns json
    language plpgsql
    stable
    security definer
    set search_path = ''
as
$$
begin
    perform public.assert_team_leader();
    return (select coalesce(json_agg(json_build_object(
            'id', m.id,
            'nickname', m.nickname,
            'joined_at', m.joined_at,
            'last_seen_at', m.last_seen_at) order by m.position), '[]'::json)
            from public.list_successors(public.request_team_id())
                     with ordinality as m (id, team_id, device_hash, nickname, is_leader,
                                           joined_at, last_seen_at, position));
end;
$$;

create or replace function transfer_leadership(p_member_id uuid)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    perform 1 from public.teams where id = public.request_team_id() for no key update;
    perform public.assert_team_leader();
    perform public.assign_team_leader(public.request_team_id(), p_member_id);
end;
$$;

create or replace function leave_team(p_successor_id uuid default null)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_team_id    uuid := public.request_team_id();
    v_was_leader boolean;
    v_successor  uuid;
begin
    perform 1 from public.teams where id = v_team_id for no key update;

    delete
    from public.team_members
    where team_id = v_team_id
      and device_hash = public.request_owner_hash()
    returning is_leader into v_was_leader;

    if v_was_leader then
        -- The chosen person may have left in the meantime.
        select s.id
        into v_successor
        from public.list_successors(v_team_id) with ordinality as s (id, team_id, device_hash, nickname, is_leader,
                                                                     joined_at, last_seen_at, position)
        order by (s.id = p_successor_id) is true desc, s.position
        limit 1;

        update public.team_members set is_leader = true where id = v_successor;
    end if;
end;
$$;

create or replace function set_team_password(p_password text default null)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    perform 1 from public.teams where id = public.request_team_id() for no key update;
    perform public.assert_team_leader();
    perform public.store_team_password(public.request_team_id(), p_password);
end;
$$;

-- An empty password opens the team to anyone with the invite link.
create or replace function store_team_password(p_team_id uuid, p_password text)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_password text := public.clean_password(p_password);
begin
    if char_length(v_password) not between 4 and 50 then
        raise exception 'invalid_password';
    end if;
    update public.teams
    set password_pending = false,
        password_hash    = extensions.crypt(v_password, extensions.gen_salt('bf', 10))
    where id = p_team_id;
end;
$$;

-- =========================================================
-- JOINING A TEAM
-- =========================================================

-- What the caller has to do to get in:
--   member   : this device already belongs to the team
--   create   : nobody leads the team yet, so choose the password
--   waiting  : the password was reset and the leader has not set a new one
--   password : enter the password
--   open     : no password
create or replace function team_join_mode(t teams)
    returns text
    language sql
    stable
    security definer
    set search_path = ''
as
$$
select case
           when exists (select 1
                        from public.team_members m
                        where m.team_id = t.id
                          and m.device_hash = public.request_owner_hash()) then 'member'
           when t.password_pending then
               case
                   when exists (select 1
                                from public.team_members m
                                where m.team_id = t.id
                                  and m.is_leader) then 'waiting'
                   else 'create' end
           when t.password_hash is not null then 'password'
           else 'open' end;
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
               'is_locked', not public.is_team_open(t.id),
               'is_closed', public.is_trip_closed(t.id),
               'has_password', t.password_hash is not null,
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
select (public.team_summary(t)::jsonb || jsonb_build_object('join_mode', public.team_join_mode(t)))::json
from public.teams t
where t.invite_code = lower(trim(p_invite_code));
$$;

-- New parameters have defaults so that cached versions of the app keep working.
drop function if exists join_team(text, text);

create or replace function join_team(
    p_invite_code text,
    p_password text default null,
    p_nickname text default null,
    p_create boolean default false
)
    returns json
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_team     public.teams;
    v_mode     text;
    v_password text := public.clean_password(p_password);
    v_client   text;
begin
    -- Locked so that two people joining at once cannot both become the leader.
    select *
    into v_team
    from public.teams
    where invite_code = lower(trim(p_invite_code))
        for no key update;

    if not found then
        return json_build_object('status', 'not_found');
    end if;

    v_mode := public.team_join_mode(v_team);

    -- A lock only keeps new people out.
    if public.is_trip_closed(v_team.id)
        or (v_mode <> 'member' and not public.is_team_open(v_team.id)) then
        return json_build_object('status', 'closed');
    end if;

    if p_create and v_mode <> 'create' then
        return json_build_object('status', 'already_set_up');
    elsif v_mode = 'create' then
        if not p_create
            or public.request_owner_hash() is null
            or nullif(trim(p_nickname), '') is null then
            return json_build_object('status', 'setup_required');
        end if;
        perform public.store_team_password(v_team.id, p_password);
    elsif v_mode = 'waiting' then
        return json_build_object('status', 'password_pending');
    elsif v_mode = 'password' then
        v_client := coalesce(
                public.request_header('cf-connecting-ip'),
                public.request_header('x-forwarded-for'),
                'unknown');
        if not public.register_auth_attempt('team:' || v_team.id, v_client) then
            return json_build_object('status', 'throttled');
        end if;
        if v_password is null
            or extensions.crypt(v_password, v_team.password_hash) <> v_team.password_hash then
            return json_build_object('status', 'wrong_password');
        end if;
        -- A correct password should not count against the group.
        delete
        from public.auth_attempts
        where scope = 'team:' || v_team.id
          and client_key = v_client;
    end if;

    perform public.register_member(v_team.id, p_nickname);
    return json_build_object('status', 'ok', 'team_id', v_team.id);
end;
$$;

drop function if exists get_current_team();

-- For members who already hold the team id. Also records the visit.
create or replace function get_current_team(p_nickname text default null)
    returns json
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_team_id uuid := public.request_team_id();
    v_leader  text;
begin
    -- Skips the write, and its lock, when nothing would change.
    if nullif(trim(p_nickname), '') is not null
        and (not exists (select 1
                         from public.team_members
                         where team_id = v_team_id
                           and device_hash = public.request_owner_hash()
                           and nickname = left(trim(p_nickname), 50)
                           and last_seen_at > now() - interval '1 hour')
            or not exists (select 1
                           from public.team_members
                           where team_id = v_team_id
                             and is_leader)) then
        perform 1 from public.teams where id = v_team_id for no key update;
        if found then
            perform public.register_member(v_team_id, p_nickname);
        end if;
    end if;

    select nickname into v_leader from public.team_members where team_id = v_team_id and is_leader;

    return (select (public.team_summary(t)::jsonb || jsonb_build_object(
            'id', t.id,
            'is_leader', public.is_team_leader(),
            'leader_name', v_leader,
            'password_pending', t.password_pending))::json
            from public.teams t
            where t.id = v_team_id);
end;
$$;

-- =========================================================
-- POSTS
-- The leader can delete any post, but only authors can edit theirs.
-- =========================================================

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
    if public.is_trip_closed(public.request_team_id()) then
        raise exception 'trip_closed';
    end if;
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
    if not public.owns_content(p_post_id) and not public.is_team_leader() then
        raise exception 'not_owner';
    end if;
    if public.is_trip_closed(public.request_team_id()) then
        raise exception 'trip_closed';
    end if;
    delete from public.posts where id = p_post_id and team_id = public.request_team_id();
end;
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
        and (public.owns_content(v_post_id::uuid) or public.is_team_leader())
        and not exists (select 1 from public.posts where id = v_post_id::uuid);
end;
$$;

-- =========================================================
-- COMMENTS
-- =========================================================

drop policy if exists "insert comments" on post_comments;
create policy "insert comments"
    on post_comments
    for insert
    to anon
    with check (
    team_id = (select request_team_id())
        and not is_trip_closed(team_id)
        and exists (select 1
                    from posts p
                    where p.id = post_comments.post_id
                      and p.team_id = post_comments.team_id)
    );

-- =========================================================
-- FUNCTION GRANTS
-- =========================================================

revoke execute on function
    clean_password(text),
    is_team_leader(),
    assert_team_leader(),
    register_member(uuid, text),
    list_successors(uuid),
    assign_team_leader(uuid, uuid),
    store_team_password(uuid, text),
    team_join_mode(teams)
    from public, anon, authenticated;

grant execute on function assign_team_leader(uuid, uuid) to service_role;

grant execute on function
    is_trip_closed(uuid),
    join_team(text, text, text, boolean),
    get_current_team(text),
    get_team_members(),
    transfer_leadership(uuid),
    leave_team(uuid),
    set_team_password(text)
    to anon;
