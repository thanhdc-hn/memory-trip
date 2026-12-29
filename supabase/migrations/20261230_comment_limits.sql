-- Limits how many comments can be sent, and lets the leader delete any comment.
-- Safe to run more than once.

create index if not exists idx_post_comments_team
    on post_comments (team_id, created_at);

create or replace function enforce_comment_rules()
    returns trigger
    language plpgsql
    security definer
    set search_path = ''
as
$$
declare
    v_device text := public.request_owner_hash();
    v_total  int;
    v_mine   int;
begin
    if v_device is null then
        raise exception 'device_required';
    end if;

    -- Lock the team row so parallel requests cannot slip past the limits.
    perform 1 from public.teams where id = new.team_id for no key update;

    -- Otherwise a backdated comment would not count as recent.
    new.created_at := clock_timestamp();

    if (select count(*) from public.post_comments where post_id = new.post_id) >= 200 then
        raise exception 'comments_full';
    end if;

    -- Owners are saved after the statement, so comments without one were sent
    -- together with this one. The team limit covers callers that rotate devices.
    select count(*), count(*) filter (where o.owner_hash is null or o.owner_hash = v_device)
    into v_total, v_mine
    from public.post_comments c
             left join public.content_owners o on o.content_id = c.id
    where c.team_id = new.team_id
      and c.created_at > clock_timestamp() - interval '1 minute';

    if v_mine >= 10 or v_total >= 60 then
        raise exception 'comments_too_fast';
    end if;
    return new;
end;
$$;

drop trigger if exists comments_enforce_rules on post_comments;
create trigger comments_enforce_rules
    before insert
    on post_comments
    for each row
execute function enforce_comment_rules();

create or replace function delete_comment(p_comment_id uuid)
    returns void
    language plpgsql
    security definer
    set search_path = ''
as
$$
begin
    if not public.owns_content(p_comment_id) and not public.is_team_leader() then
        raise exception 'not_owner';
    end if;
    if public.is_trip_closed(public.request_team_id()) then
        raise exception 'trip_closed';
    end if;

    delete from public.post_comments where id = p_comment_id and team_id = public.request_team_id();
    -- The id could be that of a post, whose author must stay known.
    if found then
        delete from public.content_owners where content_id = p_comment_id;
    end if;
end;
$$;

revoke execute on function enforce_comment_rules() from public, anon, authenticated;
