-- Audit fixes (30 Nov 2026). Money first, then privacy, sign-up state and reminders.

-- ── 1. Cash-outs: one locked transaction (no double-spend when someone taps Cash out several times at once) ──
alter table public.cash_outs drop constraint if exists cash_outs_status_check;
alter table public.cash_outs add constraint cash_outs_status_check
  check (status in ('requested','review','sending','sent','paid','payout_failed','failed','cancelled'));

create or replace function public.request_cashout(p_uid uuid, p_diamonds bigint)
returns public.cash_outs
language plpgsql security definer set search_path = public as $$
declare pa payout_accounts; cur text; tier jsonb; n int; avail bigint; yrs int; co cash_outs; bd date;
begin
  perform pg_advisory_xact_lock(hashtext('cashout:' || p_uid::text));      -- one request at a time per person
  select birthdate into bd from profile_private where id = p_uid;
  yrs := extract(year from age(current_date, bd));
  if bd is null or yrs < (cfg('min_age'))::int then raise exception 'under_age'; end if;
  select * into pa from payout_accounts where user_id = p_uid;
  if pa is null or not pa.payouts_enabled then raise exception 'payout_account_not_ready'; end if;
  if not (cfg('cashout_countries') ? pa.country) then raise exception 'country_not_supported'; end if;
  cur := case pa.country when 'GB' then 'gbp' when 'CH' then 'chf' else 'eur' end;
  select t into tier from jsonb_array_elements(cfg('cashout_tiers') -> cur) t where (t ->> 0)::bigint = p_diamonds;
  if tier is null then raise exception 'bad_tier'; end if;
  select count(*) into n from cash_outs where user_id = p_uid and status not in ('cancelled','failed')
    and created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  if n >= (cfg('cashouts_per_month'))::int then raise exception 'monthly_limit'; end if;
  select coalesce(sum(amount), 0) into avail from currency_transactions
    where user_id = p_uid and currency = 'diamonds' and (amount < 0 or available_at <= now());
  if avail < p_diamonds then raise exception 'not_enough_available'; end if;
  insert into cash_outs (user_id, diamonds, amount_minor, currency, status)
    values (p_uid, p_diamonds, (tier ->> 1)::bigint, cur, 'review') returning * into co;
  insert into currency_transactions (user_id, currency, amount, kind, ref, idempotency_key)
    values (p_uid, 'diamonds', -p_diamonds, 'cashout', co.id::text, 'cashout:' || co.id);
  return co;
end $$;
revoke all on function public.request_cashout(uuid, bigint) from public, anon, authenticated;
grant execute on function public.request_cashout(uuid, bigint) to service_role;

-- the team claims a cash-out before sending money (only one approval can ever go through)
create or replace function public.claim_cashout(p_id uuid, p_team uuid)
returns public.cash_outs
language plpgsql security definer set search_path = public as $$
declare co cash_outs; bal bigint;
begin
  select * into co from cash_outs where id = p_id for update;
  if co is null or co.status <> 'review' then raise exception 'not_in_review'; end if;
  if co.user_id = p_team then raise exception 'not_your_own'; end if;
  if not exists (select 1 from payout_accounts where user_id = co.user_id and payouts_enabled) then raise exception 'payout_account_not_ready'; end if;
  select coalesce(sum(amount), 0) into bal from currency_transactions where user_id = co.user_id and currency = 'diamonds';
  if bal < 0 then raise exception 'negative_balance'; end if;
  update cash_outs set status = 'sending', updated_at = now() where id = p_id returning * into co;
  return co;
end $$;
revoke all on function public.claim_cashout(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_cashout(uuid, uuid) to service_role;

-- money records are never deleted with an account (tax and fraud rules); account deletion will anonymise instead
alter table public.currency_transactions drop constraint if exists currency_transactions_user_id_fkey;
alter table public.currency_transactions add constraint currency_transactions_user_id_fkey foreign key (user_id) references public.profiles(id) on delete restrict;
alter table public.cash_outs drop constraint if exists cash_outs_user_id_fkey;
alter table public.cash_outs add constraint cash_outs_user_id_fkey foreign key (user_id) references public.profiles(id) on delete restrict;

-- teachers choose when Stripe pays their bank (daily / weekly / monthly)
alter table public.payout_accounts add column if not exists payout_interval text not null default 'weekly'
  check (payout_interval in ('daily','weekly','monthly'));
alter table public.payout_accounts add column if not exists payout_anchor text;   -- weekday (monday…) or day of month (1–31)

-- ── 2. Sign-up finished flag (log-in on another phone resumes an unfinished sign-up instead of skipping it) ──
alter table public.profiles add column if not exists signup_done boolean not null default false;
update public.profiles p set signup_done = true
  where exists (select 1 from public.user_languages l where l.user_id = p.id and l.kind = 'learning') and not p.signup_done;

create or replace function public.finish_signup() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from user_languages where user_id = auth.uid() and kind = 'learning') then raise exception 'languages_missing'; end if;
  update profiles set signup_done = true where id = auth.uid();
end $$;
revoke all on function public.finish_signup() from public, anon; grant execute on function public.finish_signup() to authenticated;

-- your own account in one call: the full profile + birthday (private) + languages
create or replace function public.my_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p.id is null then null else
    to_jsonb(p) || jsonb_build_object('birthdate', pp.birthdate,
      'languages', coalesce((select jsonb_agg(to_jsonb(l) order by l.position) from user_languages l where l.user_id = p.id), '[]'::jsonb)) end
  from (select auth.uid() as uid) me
  left join profiles p on p.id = me.uid
  left join profile_private pp on pp.id = me.uid
$$;
revoke all on function public.my_account() from public, anon; grant execute on function public.my_account() to authenticated;

-- ── 3. Privacy: other people can't read hidden fields (city when hidden, staff role, plan, sign-up state) ──
revoke select on public.profiles from authenticated;
grant select (id, username, display_name, country_code, show_city, show_age, show_online, bio, avatar_url, intro_video_url,
              gender, is_teacher, created_at, interests, details, time_zone) on public.profiles to authenticated;
-- city only when the person shows it (or it's you)
create or replace function public.profile_city(p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when show_city or id = auth.uid() then city end from profiles where id = p_id
$$;
revoke all on function public.profile_city(uuid) from public, anon; grant execute on function public.profile_city(uuid) to authenticated;
-- only people who finished sign-up are visible to others
drop policy if exists "profiles are visible to signed-in people" on public.profiles;
do $$ declare pol record; begin
  for pol in select policyname from pg_policies where schemaname='public' and tablename='profiles' and cmd='SELECT' loop
    execute format('drop policy %I on public.profiles', pol.policyname);
  end loop; end $$;
create policy "finished profiles are visible; you always see yours" on public.profiles for select to authenticated
  using (signup_done or id = auth.uid());

-- display-name rule also on every later change (not only at sign-up), and the sign-up flag can't be set by hand
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.plan is distinct from old.plan
       or new.is_teacher is distinct from old.is_teacher
       or new.role is distinct from old.role
       or new.username is distinct from old.username
       or new.username_changed_at is distinct from old.username_changed_at
       or new.created_at is distinct from old.created_at
       or new.country_code is distinct from old.country_code
       or new.signup_done is distinct from old.signup_done
       or (old.gender is not null and new.gender is distinct from old.gender) then
      raise exception 'not_allowed' using hint = 'This field can only be changed by TalkAmigo.';
    end if;
    if new.display_name is distinct from old.display_name
       and (new.display_name ~* '(https?://|www\.|@[a-z0-9-]+\.[a-z]{2,}|\d{6,})' or length(btrim(new.display_name)) not between 1 and 24) then
      raise exception 'name_contact_details';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- photo must be in YOUR folder of OUR storage (any TalkAmigo project: dev, staging, production)
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (avatar_url is null or
  avatar_url ~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/' || id::text || '/[A-Za-z0-9._-]+$'));

-- ── 4. Reminder emails: at least 24 h between the two, and "finished" = the sign-up flag ──
create or replace function public.unfinished_signups()
returns table (user_id uuid, email text, lang text, started_at timestamptz, sent_count int)
language sql stable security definer set search_path = public, auth as $$
  select u.id, u.email::text, coalesce(u.raw_user_meta_data->>'lang', 'en'), u.created_at, coalesce(r.sent_count, 0)
  from auth.users u
  left join public.signup_reminders r on r.user_id = u.id
  where u.email is not null
    and u.email_confirmed_at is not null
    and coalesce(r.opted_out, false) = false
    and (cfg('signup_reminders_on'))::boolean
    and not exists (select 1 from public.profiles p where p.id = u.id and p.signup_done)
    and coalesce(r.sent_count, 0) < jsonb_array_length(cfg('signup_reminder_hours'))
    and u.created_at <= now() - make_interval(hours => (cfg('signup_reminder_hours') ->> coalesce(r.sent_count, 0))::int)
    and (r.last_sent_at is null or r.last_sent_at < now() - interval '24 hours')
    and u.created_at > now() - interval '14 days'
  limit 200
$$;
revoke all on function public.unfinished_signups() from public, anon, authenticated;
grant execute on function public.unfinished_signups() to service_role;
