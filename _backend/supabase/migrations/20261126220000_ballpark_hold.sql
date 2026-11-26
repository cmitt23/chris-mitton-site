-- Let questions be held back from every host until a date.
-- The original 70 hand-written questions have been played a lot, so hold them for 14 days.
alter table public.bp_questions add column if not exists hold_until timestamptz;

update public.bp_questions set hold_until = now() + interval '14 days' where origin = 'seed';

create or replace function public.bp_pick(p_host text, p_genres text[], p_count int, p_exclude uuid[] default '{}')
returns setof public.bp_questions
language sql stable security definer set search_path = public as $$
  select q.*
  from bp_questions q
  where q.status = 'active'
    and (q.hold_until is null or q.hold_until <= now())
    and q.genre = any(p_genres)
    and not (q.id = any(coalesce(p_exclude, '{}')))
    and not exists (
      select 1 from bp_host_seen s
      where s.host_id = p_host and s.question_id = q.id
        and s.seen_seq > coalesce((select h.seq from bp_hosts h where h.host_id = p_host), 0) - 2500
    )
  order by random()
  limit greatest(0, least(p_count, 200));
$$;

create or replace function public.bp_available(p_host text, p_genres text[])
returns table (genre text, n bigint)
language sql stable security definer set search_path = public as $$
  select q.genre, count(*)
  from bp_questions q
  where q.status = 'active'
    and (q.hold_until is null or q.hold_until <= now())
    and q.genre = any(p_genres)
    and not exists (
      select 1 from bp_host_seen s
      where s.host_id = p_host and s.question_id = q.id
        and s.seen_seq > coalesce((select h.seq from bp_hosts h where h.host_id = p_host), 0) - 2500
    )
  group by q.genre;
$$;

revoke all on function public.bp_pick(text, text[], int, uuid[]), public.bp_available(text, text[]) from public, anon, authenticated;
