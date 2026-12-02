-- Public website waiting list (3 Dec 2026). People leave an email on the website to hear when TalkAmigo launches.
-- Functions only: the website can add or remove one entry, never read the list. The team reads it in the admin website.

create table if not exists public.site_waitlist (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  platform    text check (platform in ('ios','android','both')),
  learning    text check (learning ~ '^[a-z]{2,3}$'),           -- language they want to learn (code)
  country     text check (country ~ '^[A-Z]{2}$'),
  locale      text check (locale ~ '^[a-z]{2}$'),               -- website language they signed up in
  source      text check (length(source) <= 80),                -- e.g. ?utm_source=…
  consent_at  timestamptz not null default now(),               -- when they ticked "email me when TalkAmigo launches"
  token       uuid not null unique default gen_random_uuid(),   -- goes in the unsubscribe link of the launch email
  created_at  timestamptz not null default now());
alter table public.site_waitlist enable row level security;     -- no policies: functions only
revoke all on public.site_waitlist from anon, authenticated;

-- Join. Always answers the same way, so nobody can find out whether an email is already on the list.
create or replace function public.site_waitlist_join(p_email text, p_consent boolean, p_platform text default null, p_learning text default null,
  p_country text default null, p_locale text default null, p_source text default null, p_website text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, '')));
begin
  if coalesce(btrim(p_website), '') <> '' then return jsonb_build_object('ok', true); end if;   -- hidden field only robots fill in
  if p_consent is not true then raise exception 'consent_needed'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'bad_email'; end if;
  if (select count(*) from site_waitlist where created_at > now() - interval '1 hour') >= 500 then raise exception 'too_many'; end if;
  insert into site_waitlist (email, platform, learning, country, locale, source)
  values (e, case when p_platform in ('ios','android','both') then p_platform end,
          case when p_learning ~ '^[a-z]{2,3}$' then p_learning end, case when upper(p_country) ~ '^[A-Z]{2}$' then upper(p_country) end,
          case when p_locale ~ '^[a-z]{2}$' then p_locale end, nullif(left(btrim(coalesce(p_source, '')), 80), ''))
  on conflict (email) do nothing;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.site_waitlist_join(text, boolean, text, text, text, text, text, text) to anon, authenticated;

-- Leave (the link in our emails carries the token). The entry is deleted, not just marked.
create or replace function public.site_waitlist_leave(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from site_waitlist where token = p_token;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.site_waitlist_leave(uuid) to anon, authenticated;

-- Team: totals for everyone who may see the website section; email addresses only for people who may publish or handle support.
create or replace function public.admin_waitlist(p_rows int default 200) returns jsonb
language plpgsql security definer set search_path = public as $$
declare full_view boolean := has_perm('website.publish') or has_perm('support.read'); n int := least(greatest(coalesce(p_rows, 200), 0), 20000);
begin
  perform need_perm('website.read');
  if full_view and n > 200 then perform audit_write('waitlist.export', 'site_waitlist', null, jsonb_build_object('rows', n)); end if;
  return jsonb_build_object(
    'total', (select count(*) from site_waitlist),
    'last_7_days', (select count(*) from site_waitlist where created_at > now() - interval '7 days'),
    'emails_shown', full_view,
    'by_platform', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb) from (select coalesce(platform, 'not said') k, count(*) c from site_waitlist group by 1) x),
    'by_learning', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb) from (select coalesce(learning, 'not said') k, count(*) c from site_waitlist group by 1) x),
    'by_country',  (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb) from (select coalesce(country, 'not said') k, count(*) c from site_waitlist group by 1) x),
    'by_locale',   (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb) from (select coalesce(locale, 'not said') k, count(*) c from site_waitlist group by 1) x),
    'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'n', c) order by d), '[]'::jsonb)
               from (select (created_at at time zone 'utc')::date d, count(*) c from site_waitlist where created_at > now() - interval '30 days' group by 1) x),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'email', case when full_view then w.email else regexp_replace(w.email, '^(.).*(@.*)$', '\1•••\2') end,
               'platform', w.platform, 'learning', w.learning, 'country', w.country, 'locale', w.locale, 'source', w.source, 'created_at', w.created_at) order by w.created_at desc), '[]'::jsonb)
             from (select * from site_waitlist order by created_at desc limit n) w));
end $$;
revoke all on function public.admin_waitlist(int) from public, anon;
grant execute on function public.admin_waitlist(int) to authenticated;

-- Team: remove one person (they asked by email).
create or replace function public.admin_waitlist_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (has_perm('website.publish') or has_perm('support.act')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from site_waitlist where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform audit_write('waitlist.remove', p_id::text, null, null);
end $$;
revoke all on function public.admin_waitlist_remove(uuid) from public, anon;
grant execute on function public.admin_waitlist_remove(uuid) to authenticated;
