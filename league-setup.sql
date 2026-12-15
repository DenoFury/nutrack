-- FitTrack "Compete" (leagues with friends): one-time database setup.
--
-- This only ADDS new tables and functions. It does not touch app_state, your accounts or any
-- existing data, and it is safe to run more than once.
--
-- How to run it: Supabase dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
--
-- Security model:
--   * Only signed-in users can do anything here (the anon role gets nothing).
--   * You can only see a league, its members and their weekly totals if you are a member of it.
--   * You can only write your own weekly totals, and only into leagues you are a member of.
--   * Joining a league is only possible through join_league(), which needs the secret invite code.
--     The code is never readable by someone who is not already a member.

-- ---------------------------------------------------------------- tables

create table if not exists public.leagues (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  code        text not null unique check (code ~ '^[0-9A-F]{12}$'),
  created_by  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id   uuid not null references public.leagues(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  nick        text not null check (char_length(nick) between 1 and 20),
  joined_at   timestamptz not null default now(),
  primary key (league_id, user_id)
);
create index if not exists league_members_user_idx on public.league_members (user_id);
create unique index if not exists league_members_nick_uq on public.league_members (league_id, lower(nick));

-- One row per person, league and week. "week" is the Monday of that week.
create table if not exists public.league_weeks (
  league_id   uuid not null,
  user_id     uuid not null,
  week        date not null check (extract(isodow from week) = 1),
  muscles     jsonb not null default '{}'::jsonb check (octet_length(muscles::text) <= 3000),
  vol         numeric not null default 0 check (vol >= 0 and vol <= 100000000),
  sets        integer not null default 0 check (sets >= 0 and sets <= 5000),
  primary key (league_id, user_id, week),
  foreign key (league_id, user_id) references public.league_members (league_id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- row level security

alter table public.leagues        enable row level security;
alter table public.league_members enable row level security;
alter table public.league_weeks   enable row level security;

-- Used by the policies. security definer so it can read league_members without recursing into its own policy.
create or replace function public.is_league_member(l uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.league_members where league_id = l and user_id = auth.uid())
$$;
revoke all on function public.is_league_member(uuid) from public, anon;
grant execute on function public.is_league_member(uuid) to authenticated;

drop policy if exists leagues_select on public.leagues;
create policy leagues_select on public.leagues
  for select to authenticated using (public.is_league_member(id));

drop policy if exists members_select on public.league_members;
create policy members_select on public.league_members
  for select to authenticated using (public.is_league_member(league_id));

drop policy if exists members_update_own on public.league_members;
create policy members_update_own on public.league_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists members_delete_own on public.league_members;
create policy members_delete_own on public.league_members
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists weeks_select on public.league_weeks;
create policy weeks_select on public.league_weeks
  for select to authenticated using (public.is_league_member(league_id));

drop policy if exists weeks_insert_own on public.league_weeks;
create policy weeks_insert_own on public.league_weeks
  for insert to authenticated with check (user_id = auth.uid() and public.is_league_member(league_id));

drop policy if exists weeks_update_own on public.league_weeks;
create policy weeks_update_own on public.league_weeks
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_league_member(league_id));

drop policy if exists weeks_delete_own on public.league_weeks;
create policy weeks_delete_own on public.league_weeks
  for delete to authenticated using (user_id = auth.uid());

-- Table privileges: nothing for anon, and only what the app needs for signed-in users.
revoke all on public.leagues, public.league_members, public.league_weeks from anon, authenticated;
grant select                         on public.leagues        to authenticated;
grant select, delete                 on public.league_members to authenticated;
grant update (nick)                  on public.league_members to authenticated;
grant select, insert, update, delete on public.league_weeks   to authenticated;

-- ---------------------------------------------------------------- creating and joining (the only way in)

create or replace function public.create_league(p_name text, p_nick text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  lid uuid;
  c   text;
  n   int := 0;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  p_name := btrim(coalesce(p_name, ''));
  p_nick := btrim(coalesce(p_nick, ''));
  if char_length(p_name) not between 1 and 40 or char_length(p_nick) not between 1 and 20 then
    raise exception 'bad name';
  end if;
  if (select count(*) from public.league_members where user_id = auth.uid()) >= 10 then
    raise exception 'too many leagues';
  end if;
  loop
    -- 12 random hex characters from the database's secure random generator
    c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    begin
      insert into public.leagues (name, code, created_by) values (p_name, c, auth.uid()) returning id into lid;
      exit;
    exception when unique_violation then
      n := n + 1;
      if n > 5 then raise; end if;
    end;
  end loop;
  insert into public.league_members (league_id, user_id, nick) values (lid, auth.uid(), p_nick);
  return lid;
end
$$;

create or replace function public.join_league(p_code text, p_nick text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  lid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  p_code := upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
  p_nick := btrim(coalesce(p_nick, ''));
  if char_length(p_nick) not between 1 and 20 then raise exception 'bad name'; end if;
  select id into lid from public.leagues where code = p_code;
  if lid is null then
    perform pg_sleep(0.5);   -- slows down anyone guessing codes
    raise exception 'unknown code';
  end if;
  if (select count(*) from public.league_members where league_id = lid) >= 20
     and not exists (select 1 from public.league_members where league_id = lid and user_id = auth.uid()) then
    raise exception 'league full';
  end if;
  if (select count(*) from public.league_members where user_id = auth.uid()) >= 10
     and not exists (select 1 from public.league_members where league_id = lid and user_id = auth.uid()) then
    raise exception 'too many leagues';
  end if;
  insert into public.league_members (league_id, user_id, nick) values (lid, auth.uid(), p_nick)
    on conflict (league_id, user_id) do update set nick = excluded.nick;
  return lid;
end
$$;

revoke all on function public.create_league(text, text) from public, anon;
revoke all on function public.join_league(text, text)   from public, anon;
grant execute on function public.create_league(text, text) to authenticated;
grant execute on function public.join_league(text, text)   to authenticated;
