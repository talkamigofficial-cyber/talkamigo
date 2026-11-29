-- TalkAmigo — accounts and profiles (roadmap step 2, part 1). 29 Nov 2026.
-- Plain-English summary:
--   * profiles          : what other people can see (name, @username, country, city, bio, photo…).
--   * profile_private   : the birthday. Only the owner can read it; others only ever see the age (if the owner allows it).
--   * user_languages    : languages spoken natively and learned (with level A1–C2).
--   * app_config        : rules that can change without an app update (minimum age, username rules, limits…).
-- Every table has Row Level Security on. Important rules (18+, username rules, plan, teacher status) are checked HERE on the
-- server, never only in the app. Profiles are created and languages are changed only through the functions below, so the
-- checks can't be skipped.

create extension if not exists citext with schema extensions;

-- ── app_config ─────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.app_config (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
drop policy if exists "app_config readable by everyone" on public.app_config;
create policy "app_config readable by everyone" on public.app_config for select to anon, authenticated using (true);
-- (no insert/update/delete policies: only the team changes these, from the admin site / service role)

insert into public.app_config (key, value) values
  ('min_age',                '18'),
  ('username_change_days',   '30'),
  ('max_native_languages',   '3'),
  ('max_learning_languages', '{"standard":3,"plus":5,"infinity":5}'),
  ('reserved_usernames',     '["admin","administrator","support","help","talkamigo","talk_amigo","official","team","staff","moderator","mod","security","safety","root","system","api","stripe","apple","google","null","undefined","me","you","everyone"]')
on conflict (key) do nothing;

create or replace function public.cfg(k text) returns jsonb
language sql stable security definer set search_path = public as $$
  select value from public.app_config where key = k
$$;

-- ── profiles ───────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  username            extensions.citext not null unique
                        check (username ~ '^[a-z0-9]([a-z0-9._]{1,18}[a-z0-9])$'),
  display_name        text not null check (char_length(btrim(display_name)) between 1 and 24),
  country_code        text not null check (country_code ~ '^[A-Z]{2}$'),
  city                text check (city is null or char_length(city) <= 40),
  show_city           boolean not null default true,
  show_age            boolean not null default true,
  show_online         boolean not null default true,
  bio                 text check (bio is null or char_length(bio) <= 300),
  avatar_url          text,
  intro_video_url     text,
  gender              text check (gender is null or gender in ('woman','man','other','unspecified')),
  plan                text not null default 'standard' check (plan in ('standard','plus','infinity')),
  is_teacher          boolean not null default false,
  role                text not null default 'user' check (role in ('user','team','admin')),
  username_changed_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles readable by signed-in people" on public.profiles;
create policy "profiles readable by signed-in people" on public.profiles for select to authenticated using (true);
drop policy if exists "people update their own profile" on public.profiles;
create policy "people update their own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- no insert policy (profiles are created by complete_signup) and no delete policy (account deletion is a server flow)

-- Fields a person may NOT change themselves: plan (comes from Apple/Google purchases), teacher status and role (set by the
-- team), the account id, and the username (only through change_username, which applies the 30-day rule).
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.plan is distinct from old.plan
       or new.is_teacher is distinct from old.is_teacher
       or new.role is distinct from old.role
       or new.username is distinct from old.username
       or new.username_changed_at is distinct from old.username_changed_at
       or new.created_at is distinct from old.created_at then
      raise exception 'not_allowed' using hint = 'This field can only be changed by TalkAmigo.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- ── profile_private (birthday) ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.profile_private (
  id         uuid primary key references public.profiles(id) on delete cascade,
  birthdate  date not null,
  created_at timestamptz not null default now()
);
alter table public.profile_private enable row level security;
drop policy if exists "people read their own private data" on public.profile_private;
create policy "people read their own private data" on public.profile_private for select to authenticated using (id = auth.uid());
-- no write policies: the birthday is set once at sign-up and is then fixed (support only)

-- ── user_languages ─────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.user_languages (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  language_code text not null check (language_code ~ '^[a-z]{2,3}(-[A-Za-z]{2,4})?$'),
  kind          text not null check (kind in ('native','learning')),
  level         text check (level in ('A1','A2','B1','B2','C1','C2')),
  position      smallint not null default 0,
  primary key (user_id, language_code),
  check ((kind = 'native' and level is null) or (kind = 'learning' and level is not null))
);
alter table public.user_languages enable row level security;
drop policy if exists "languages readable by signed-in people" on public.user_languages;
create policy "languages readable by signed-in people" on public.user_languages for select to authenticated using (true);
-- no write policies: changed only through set_languages (all at once, checked)

-- ── helper checks ──────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.username_problem(u text) returns text
language plpgsql stable security definer set search_path = public as $$
declare n text := lower(btrim(coalesce(u, '')));
begin
  if char_length(n) < 3 then return 'too_short'; end if;
  if char_length(n) > 20 then return 'too_long'; end if;
  if n !~ '^[a-z0-9._]+$' then return 'bad_characters'; end if;
  if n ~ '^[._]' or n ~ '[._]$' then return 'bad_start_or_end'; end if;
  if (cfg('reserved_usernames')) ? n then return 'reserved'; end if;
  if exists (select 1 from profiles where username = n and id is distinct from auth.uid()) then return 'taken'; end if;
  return null;
end $$;

-- "✓ @sam_talks is available" — usable during sign-up
create or replace function public.username_available(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.username_problem(u) is null
$$;

-- Age shown to others ("Sam, 27") without ever revealing the birthday; nothing if the person hides their age.
create or replace function public.profile_age(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select case when p.show_age or p.id = auth.uid() then extract(year from age(current_date, pp.birthdate))::int end
  from profiles p join profile_private pp on pp.id = p.id where p.id = uid
$$;

-- ── complete_signup: creates the profile in one go, with every check on the server ─────────────────────────
create or replace function public.complete_signup(
  p_username text, p_display_name text, p_birthdate date, p_country_code text,
  p_city text default null, p_show_city boolean default true
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  uid  uuid := auth.uid();
  prob text;
  yrs  int;
  row  public.profiles;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from profiles where id = uid) then raise exception 'already_signed_up'; end if;
  if p_birthdate is null or p_birthdate > current_date then raise exception 'bad_birthdate'; end if;
  yrs := extract(year from age(current_date, p_birthdate));
  if yrs < (cfg('min_age'))::int then raise exception 'under_age' using hint = 'TalkAmigo is 18+.'; end if;
  if yrs > 120 then raise exception 'bad_birthdate'; end if;
  prob := username_problem(p_username);
  if prob is not null then raise exception 'username_%', prob; end if;
  if p_display_name ~* '(https?://|www\.|@[a-z0-9-]+\.[a-z]{2,}|\d{6,})' then raise exception 'name_contact_details'; end if;

  insert into profiles (id, username, display_name, country_code, city, show_city)
  values (uid, lower(btrim(p_username)), btrim(p_display_name), upper(p_country_code), nullif(btrim(p_city), ''), coalesce(p_show_city, true))
  returning * into row;
  insert into profile_private (id, birthdate) values (uid, p_birthdate);
  return row;
end $$;

-- ── change_username: at most once every N days (app_config) ────────────────────────────────────────────────
create or replace function public.change_username(p_username text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); prob text; last timestamptz; created timestamptz; row public.profiles; days int := (cfg('username_change_days'))::int;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select username_changed_at, created_at into last, created from profiles where id = uid;
  if not found then raise exception 'no_profile'; end if;
  if last is not null and last > now() - make_interval(days => days) then
    raise exception 'username_too_soon' using hint = to_char(last + make_interval(days => days), 'YYYY-MM-DD');
  end if;
  prob := username_problem(p_username);
  if prob is not null then raise exception 'username_%', prob; end if;
  update profiles set username = lower(btrim(p_username)), username_changed_at = now() where id = uid returning * into row;
  return row;
end $$;

-- ── set_languages: replaces all of a person's languages at once ────────────────────────────────────────────
-- p_native   : ordered list, e.g. '{en,fr}'            (1 to max_native_languages; the first is the main one)
-- p_learning : ordered list of {"code":"es","level":"A2"} (1 to max_learning_languages for the person's plan)
create or replace function public.set_languages(p_native text[], p_learning jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pl text; maxl int; n int; l int; i int;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select plan into pl from profiles where id = uid;
  if not found then raise exception 'no_profile'; end if;
  n := coalesce(array_length(p_native, 1), 0);
  l := coalesce(jsonb_array_length(p_learning), 0);
  maxl := (cfg('max_learning_languages') ->> pl)::int;
  if n < 1 or n > (cfg('max_native_languages'))::int then raise exception 'native_count'; end if;
  if l < 1 or l > maxl then raise exception 'learning_count'; end if;
  if exists (select 1 from jsonb_array_elements(p_learning) e where (e->>'code') = any(p_native)) then raise exception 'native_and_learning'; end if;
  if (select count(distinct x) from unnest(p_native) x) <> n then raise exception 'duplicate_language'; end if;
  if (select count(distinct e->>'code') from jsonb_array_elements(p_learning) e) <> l then raise exception 'duplicate_language'; end if;

  delete from user_languages where user_id = uid;
  for i in 1..n loop
    insert into user_languages (user_id, language_code, kind, level, position) values (uid, p_native[i], 'native', null, i - 1);
  end loop;
  insert into user_languages (user_id, language_code, kind, level, position)
  select uid, e.value->>'code', 'learning', e.value->>'level', (e.ordinality - 1)::smallint
  from jsonb_array_elements(p_learning) with ordinality e;
end $$;

-- ── who may call what ──────────────────────────────────────────────────────────────────────────────────────
revoke all on function public.complete_signup(text, text, date, text, text, boolean) from public, anon;
revoke all on function public.change_username(text) from public, anon;
revoke all on function public.set_languages(text[], jsonb) from public, anon;
revoke all on function public.profile_age(uuid) from public, anon;
revoke all on function public.username_problem(text) from public;
grant execute on function public.complete_signup(text, text, date, text, text, boolean) to authenticated;
grant execute on function public.change_username(text) to authenticated;
grant execute on function public.set_languages(text[], jsonb) to authenticated;
grant execute on function public.profile_age(uuid) to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.username_problem(text) to anon, authenticated;

grant select on public.app_config to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.profile_private to authenticated;
grant select on public.user_languages to authenticated;
