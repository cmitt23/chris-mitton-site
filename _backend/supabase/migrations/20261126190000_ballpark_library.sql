-- Ballpark question library
-- Questions are written by Claude (or seeded by hand), checked, and reused.
-- A host (one TV/browser) doesn't see a question again until it has played
-- 2,500 other questions. Only the `ballpark` Edge Function (service role)
-- touches these tables; RLS with no policies blocks browser access.

create extension if not exists pg_trgm;

create table if not exists public.bp_questions (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  genre         text not null,
  q             text not null,
  a             numeric not null check (a >= 0),
  u             text not null default '',
  ab            boolean not null default false,   -- approximate answer ("about")
  yr            boolean not null default false,   -- answer is a year
  f             text not null default '',         -- fun fact shown on reveal
  source_url    text,
  source_quote  text,
  origin        text not null default 'ai',       -- 'ai' | 'seed'
  model         text,
  difficulty    smallint,                         -- 1 (easy) .. 5 (nobody knows)
  fun           smallint,                         -- 1 .. 5
  status        text not null default 'active' check (status in ('active','flagged','retired')),
  flag_reason   text,
  times_used    integer not null default 0,
  guesses_n     integer not null default 0,
  exact_n       integer not null default 0,
  log_err_sum   double precision not null default 0  -- sum of |log10(guess/answer)| over guesses
);
create index if not exists bp_questions_genre_status on public.bp_questions (genre, status);
create index if not exists bp_questions_q_trgm on public.bp_questions using gin (q gin_trgm_ops);

create table if not exists public.bp_hosts (
  host_id     text primary key,
  seq         bigint not null default 0,      -- how many questions this host has played
  created_at  timestamptz not null default now(),
  gen_day     date,
  gen_count   integer not null default 0      -- AI questions requested today (rate limit)
);

create table if not exists public.bp_host_seen (
  host_id     text not null references public.bp_hosts(host_id) on delete cascade,
  question_id uuid not null references public.bp_questions(id) on delete cascade,
  seen_seq    bigint not null,
  seen_at     timestamptz not null default now(),
  primary key (host_id, question_id)
);

create table if not exists public.bp_gen_log (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  host_id     text,
  genres      text[],
  asked       integer,
  kept        integer,
  dropped     jsonb,
  ms          integer,
  usage       jsonb,
  error       text
);

alter table public.bp_questions  enable row level security;
alter table public.bp_hosts      enable row level security;
alter table public.bp_host_seen  enable row level security;
alter table public.bp_gen_log    enable row level security;
revoke all on public.bp_questions, public.bp_hosts, public.bp_host_seen, public.bp_gen_log from anon, authenticated;

-- Pick up to p_count questions this host may see: active, in the chosen genres,
-- not excluded, and not seen within the host's last 2,500 questions.
create or replace function public.bp_pick(p_host text, p_genres text[], p_count int, p_exclude uuid[] default '{}')
returns setof public.bp_questions
language sql stable security definer set search_path = public as $$
  select q.*
  from bp_questions q
  where q.status = 'active'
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

-- Count how many questions per genre this host can still play.
create or replace function public.bp_available(p_host text, p_genres text[])
returns table (genre text, n bigint)
language sql stable security definer set search_path = public as $$
  select q.genre, count(*)
  from bp_questions q
  where q.status = 'active' and q.genre = any(p_genres)
    and not exists (
      select 1 from bp_host_seen s
      where s.host_id = p_host and s.question_id = q.id
        and s.seen_seq > coalesce((select h.seq from bp_hosts h where h.host_id = p_host), 0) - 2500
    )
  group by q.genre;
$$;

-- Record that a host played a question, plus how close the guesses were.
create or replace function public.bp_played(p_host text, p_qid uuid, p_guesses numeric[])
returns void
language plpgsql security definer set search_path = public as $$
declare v_seq bigint; v_a numeric; g numeric; v_exact int := 0; v_err double precision := 0; v_n int := 0;
begin
  insert into bp_hosts (host_id, seq) values (p_host, 1)
    on conflict (host_id) do update set seq = bp_hosts.seq + 1
    returning seq into v_seq;
  insert into bp_host_seen (host_id, question_id, seen_seq) values (p_host, p_qid, v_seq)
    on conflict (host_id, question_id) do update set seen_seq = excluded.seen_seq, seen_at = now();
  select a into v_a from bp_questions where id = p_qid;
  if v_a is not null then
    foreach g in array coalesce(p_guesses, '{}') loop
      v_n := v_n + 1;
      if g = v_a then v_exact := v_exact + 1; end if;
      if g > 0 and v_a > 0 then v_err := v_err + abs(log(g / v_a)); else v_err := v_err + 1; end if;
    end loop;
    update bp_questions set times_used = times_used + 1, guesses_n = guesses_n + v_n,
      exact_n = exact_n + v_exact, log_err_sum = log_err_sum + v_err
    where id = p_qid;
  end if;
end;
$$;

-- Closest existing questions by text similarity (used to reject near-duplicates).
create or replace function public.bp_similar(p_text text, p_min real default 0.45)
returns table (id uuid, q text, sim real)
language sql stable security definer set search_path = public as $$
  select id, q, similarity(q, p_text) as sim
  from bp_questions
  where status <> 'retired' and q % p_text and similarity(q, p_text) >= p_min
  order by sim desc limit 3;
$$;

revoke all on function public.bp_pick(text, text[], int, uuid[]), public.bp_available(text, text[]),
  public.bp_played(text, uuid, numeric[]), public.bp_similar(text, real) from public, anon, authenticated;
