-- Public website, 5 Dec 2026: (1) page-view counts with no cookies and nothing that identifies a visitor,
-- (2) "I'd like to teach" notes from the Teachers page. Functions only: the website can add, never read.

-- ── 1. Page views ──────────────────────────────────────────────────────────────────────────────────────────────
-- One row per day + page + site language + where the visitor came from + kind of screen. Only counters: no IP address,
-- no visitor id, no cookie. "entries" counts page views that arrived from outside the site (a rough count of visits).
create table if not exists public.site_visits (
  day     date not null default (now() at time zone 'utc')::date,
  path    text not null check (path ~ '^/[a-z0-9/_-]{0,80}$'),
  locale  text not null check (locale ~ '^[a-z]{2}$'),
  ref     text not null default '' check (ref ~ '^[a-z0-9.-]{0,60}$'),       -- website they came from (host name only), '' = typed or unknown
  device  text not null check (device in ('phone','tablet','desktop')),
  views   int  not null default 0,
  entries int  not null default 0,
  primary key (day, path, locale, ref, device));
alter table public.site_visits enable row level security;                     -- no policies: functions only
revoke all on public.site_visits from anon, authenticated;

create or replace function public.site_visit(p_path text, p_locale text default 'en', p_ref text default '', p_device text default 'desktop', p_entry boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'utc')::date; r text := regexp_replace(lower(btrim(coalesce(p_ref, ''))), '^www\.', '');
begin
  if p_path is null or p_path !~ '^/[a-z0-9/_-]{0,80}$' then return; end if;                -- anything odd is ignored, never an error
  if r !~ '^[a-z0-9.-]{0,60}$' then r := ''; end if;
  -- ceilings so a script cannot fill the table: 200,000 views or 4,000 different rows a day
  if (select coalesce(sum(views), 0) from site_visits where day = d) >= 200000 then return; end if;
  if r <> '' and (select count(*) from site_visits where day = d) >= 4000 then r := 'other'; end if;
  insert into site_visits (day, path, locale, ref, device, views, entries)
  values (d, p_path, case when p_locale ~ '^[a-z]{2}$' then p_locale else 'en' end, r,
          case when p_device in ('phone','tablet','desktop') then p_device else 'desktop' end, 1, case when p_entry then 1 else 0 end)
  on conflict (day, path, locale, ref, device) do update set views = site_visits.views + 1, entries = site_visits.entries + excluded.entries;
end $$;
revoke all on function public.site_visit(text, text, text, text, boolean) from public;
grant execute on function public.site_visit(text, text, text, text, boolean) to anon, authenticated;

create or replace function public.admin_site_visits(p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int := least(greatest(coalesce(p_days, 30), 1), 365); since date := (now() at time zone 'utc')::date - (n - 1);
begin
  perform need_perm('website.read');
  return jsonb_build_object('days', n,
    'views',   (select coalesce(sum(views), 0)   from site_visits where day >= since),
    'entries', (select coalesce(sum(entries), 0) from site_visits where day >= since),
    'today',   (select coalesce(sum(views), 0)   from site_visits where day = (now() at time zone 'utc')::date),
    'by_day',  (select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'views', coalesce(v.views, 0), 'entries', coalesce(v.entries, 0)) order by g), '[]'::jsonb)
                from generate_series(since, (now() at time zone 'utc')::date, interval '1 day') g
                left join (select day, sum(views) views, sum(entries) entries from site_visits where day >= since group by day) v on v.day = g::date),
    'by_path',   (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb) from (select path k, sum(views) c from site_visits where day >= since group by 1 order by 2 desc limit 30) x),
    'by_ref',    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb) from (select ref k, sum(entries) c from site_visits where day >= since and entries > 0 group by 1 order by 2 desc limit 20) x),
    'by_locale', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb) from (select locale k, sum(views) c from site_visits where day >= since group by 1) x),
    'by_device', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb) from (select device k, sum(views) c from site_visits where day >= since group by 1) x));
end $$;
revoke all on function public.admin_site_visits(int) from public, anon;
grant execute on function public.admin_site_visits(int) to authenticated;

-- ── 2. "I'd like to teach" ─────────────────────────────────────────────────────────────────────────────────────
-- Not the teacher application (that happens in the app, with identity and payout checks). Only a note so we can email them when applications open.
create table if not exists public.site_teacher_interest (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 80),
  email       text not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  teaches     text not null check (length(teaches) between 1 and 120),      -- languages, in their own words
  experience  text check (experience in ('none','under1','1to3','over3')),
  country     text check (country ~ '^[A-Z]{2}$'),
  note        text check (length(note) <= 1000),
  locale      text check (locale ~ '^[a-z]{2}$'),
  status      text not null default 'new' check (status in ('new','contacted','closed')),
  consent_at  timestamptz not null default now(),
  created_at  timestamptz not null default now());
alter table public.site_teacher_interest enable row level security;         -- no policies: functions only
revoke all on public.site_teacher_interest from anon, authenticated;

-- Always answers the same way, so nobody can find out whether an email is already there.
create or replace function public.site_teacher_interest_send(p_name text, p_email text, p_teaches text, p_consent boolean, p_experience text default null,
  p_country text default null, p_note text default null, p_locale text default null, p_website text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''))); nm text := btrim(coalesce(p_name, '')); te text := btrim(coalesce(p_teaches, ''));
begin
  if coalesce(btrim(p_website), '') <> '' then return jsonb_build_object('ok', true); end if;   -- hidden field only robots fill in
  if p_consent is not true then raise exception 'consent_needed'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'bad_email'; end if;
  if nm = '' or length(nm) > 80 or te = '' or length(te) > 120 then raise exception 'bad_value'; end if;
  if (select count(*) from site_teacher_interest where created_at > now() - interval '1 hour') >= 100 then raise exception 'too_many'; end if;
  insert into site_teacher_interest (name, email, teaches, experience, country, note, locale)
  values (nm, e, te, case when p_experience in ('none','under1','1to3','over3') then p_experience end, case when upper(p_country) ~ '^[A-Z]{2}$' then upper(p_country) end,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), case when p_locale ~ '^[a-z]{2}$' then p_locale end)
  on conflict (email) do nothing;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.site_teacher_interest_send(text, text, text, boolean, text, text, text, text, text) from public;
grant execute on function public.site_teacher_interest_send(text, text, text, boolean, text, text, text, text, text) to anon, authenticated;

-- Team: totals for everyone who may see the website section; names, emails and notes only for people who may publish or handle support.
create or replace function public.admin_teacher_interest(p_rows int default 200) returns jsonb
language plpgsql security definer set search_path = public as $$
declare full_view boolean := has_perm('website.publish') or has_perm('support.read'); n int := least(greatest(coalesce(p_rows, 200), 0), 2000);
begin
  perform need_perm('website.read');
  return jsonb_build_object(
    'total', (select count(*) from site_teacher_interest),
    'new',   (select count(*) from site_teacher_interest where status = 'new'),
    'last_7_days', (select count(*) from site_teacher_interest where created_at > now() - interval '7 days'),
    'details_shown', full_view,
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', case when full_view then w.name else '•••' end,
               'email', case when full_view then w.email else regexp_replace(w.email, '^(.).*(@.*)$', '\1•••\2') end,
               'teaches', w.teaches, 'experience', w.experience, 'country', w.country, 'note', case when full_view then w.note end,
               'locale', w.locale, 'status', w.status, 'created_at', w.created_at) order by w.created_at desc), '[]'::jsonb)
             from (select * from site_teacher_interest order by created_at desc limit n) w));
end $$;
revoke all on function public.admin_teacher_interest(int) from public, anon;
grant execute on function public.admin_teacher_interest(int) to authenticated;

create or replace function public.admin_teacher_interest_set(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare old text;
begin
  if not (has_perm('website.publish') or has_perm('support.act')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_status not in ('new','contacted','closed') then raise exception 'bad_value'; end if;
  select status into old from site_teacher_interest where id = p_id;
  if not found then raise exception 'not_found'; end if;
  update site_teacher_interest set status = p_status where id = p_id;
  perform audit_write('teacher_interest.status', p_id::text, to_jsonb(old), to_jsonb(p_status));
end $$;
revoke all on function public.admin_teacher_interest_set(uuid, text) from public, anon;
grant execute on function public.admin_teacher_interest_set(uuid, text) to authenticated;

create or replace function public.admin_teacher_interest_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (has_perm('website.publish') or has_perm('support.act')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from site_teacher_interest where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform audit_write('teacher_interest.remove', p_id::text, null, null);
end $$;
revoke all on function public.admin_teacher_interest_remove(uuid) from public, anon;
grant execute on function public.admin_teacher_interest_remove(uuid) to authenticated;
