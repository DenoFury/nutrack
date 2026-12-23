-- FitTrack "Compete" upgrade: more ways to win, workouts per week, and a feed with reactions.
--
-- Run this AFTER league-setup.sql. Like that file, it only ADDS things:
--   * two new columns with safe defaults (existing rows keep working, nothing is rewritten),
--   * one function to change a league's scoring,
--   * two new tables for the feed and reactions.
-- It never touches app_state, your accounts, or any existing league data, and it is safe to run more than once.
--
-- How to run it: Supabase dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
-- Until you run it, the app keeps working exactly as before; the new parts just stay hidden.

-- ---------------------------------------------------------------- scoring mode per league

alter table public.leagues add column if not exists mode text not null default 'vol';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'leagues_mode_chk') then
    alter table public.leagues add constraint leagues_mode_chk check (mode ~ '^(vol|sets|days|imp|m:(Chest|Back|Shoulders|Biceps|Triceps|Forearms|Abs|Quads|Hamstrings|Glutes|Calves))$');
  end if;
end $$;

-- Only the person who created a league can change how it is scored.
create or replace function public.set_league_mode(p_league uuid, p_mode text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.leagues where id = p_league and created_by = auth.uid()) then
    raise exception 'not owner';
  end if;
  update public.leagues set mode = p_mode where id = p_league;   -- the check constraint rejects unknown modes
end
$$;
revoke all on function public.set_league_mode(uuid, text) from public, anon;
grant execute on function public.set_league_mode(uuid, text) to authenticated;

-- ---------------------------------------------------------------- workouts per week

alter table public.league_weeks add column if not exists days integer not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'league_weeks_days_chk') then
    alter table public.league_weeks add constraint league_weeks_days_chk check (days between 0 and 7);
  end if;
end $$;

-- ---------------------------------------------------------------- feed: PRs and finished workouts

create table if not exists public.league_events (
  id          uuid primary key default gen_random_uuid(),
  league_id   uuid not null,
  user_id     uuid not null,
  kind        text not null check (kind in ('pr', 'workout')),
  body        jsonb not null default '{}'::jsonb check (octet_length(body::text) <= 400),
  k           text not null check (char_length(k) between 1 and 80),   -- the app's de-duplication key
  created_at  timestamptz not null default now(),
  unique (league_id, user_id, k),
  foreign key (league_id, user_id) references public.league_members (league_id, user_id) on delete cascade
);
create index if not exists league_events_feed_idx on public.league_events (league_id, created_at desc);

-- At most 40 feed posts per person per league per day, so nobody can flood a league.
create or replace function public.league_events_limit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if (select count(*) from public.league_events
      where league_id = new.league_id and user_id = new.user_id and created_at > now() - interval '1 day') >= 40 then
    raise exception 'too many posts';
  end if;
  new.created_at := now();   -- clients cannot backdate posts
  return new;
end
$$;
drop trigger if exists league_events_limit on public.league_events;
create trigger league_events_limit before insert on public.league_events for each row execute function public.league_events_limit();

create table if not exists public.league_reactions (
  event_id    uuid not null references public.league_events (id) on delete cascade,
  league_id   uuid not null,
  user_id     uuid not null,
  emoji       text not null check (emoji in ('💪', '🔥', '👏')),
  primary key (event_id, user_id, emoji),
  foreign key (league_id, user_id) references public.league_members (league_id, user_id) on delete cascade
);
create index if not exists league_reactions_league_idx on public.league_reactions (league_id);

-- A reaction must belong to the same league as the post it reacts to.
create or replace function public.league_reactions_check()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.league_events where id = new.event_id and league_id = new.league_id) then
    raise exception 'bad event';
  end if;
  return new;
end
$$;
drop trigger if exists league_reactions_check on public.league_reactions;
create trigger league_reactions_check before insert on public.league_reactions for each row execute function public.league_reactions_check();

-- ---------------------------------------------------------------- row level security for the new tables

alter table public.league_events    enable row level security;
alter table public.league_reactions enable row level security;

drop policy if exists events_select on public.league_events;
create policy events_select on public.league_events
  for select to authenticated using (public.is_league_member(league_id));

drop policy if exists events_insert_own on public.league_events;
create policy events_insert_own on public.league_events
  for insert to authenticated with check (user_id = auth.uid() and public.is_league_member(league_id));

drop policy if exists events_delete_own on public.league_events;
create policy events_delete_own on public.league_events
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists reactions_select on public.league_reactions;
create policy reactions_select on public.league_reactions
  for select to authenticated using (public.is_league_member(league_id));

drop policy if exists reactions_insert_own on public.league_reactions;
create policy reactions_insert_own on public.league_reactions
  for insert to authenticated with check (user_id = auth.uid() and public.is_league_member(league_id));

drop policy if exists reactions_delete_own on public.league_reactions;
create policy reactions_delete_own on public.league_reactions
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.league_events, public.league_reactions from anon, authenticated;
grant select, insert, delete on public.league_events    to authenticated;
grant select, insert, delete on public.league_reactions to authenticated;
-- league_weeks already allows signed-in users to insert and update their own rows, which now includes "days".

-- Ask the API to pick up the new columns and tables straight away.
notify pgrst, 'reload schema';
