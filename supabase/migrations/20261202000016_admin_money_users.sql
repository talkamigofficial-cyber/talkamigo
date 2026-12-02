-- Admin website, part 2 (2 Dec 2026): Money pages and user management.
-- Everything here is read through permission-checked functions; the money rules themselves (ledger, holds, claim-before-send,
-- idempotency keys) are unchanged. New money action: declining a cash-out (Diamonds go back once, same key as a failed transfer).

-- ── 0. "does THIS person have the permission" (for server functions that act for someone, e.g. the payouts function) ──
create or replace function public.uid_has_perm(p_uid uuid, p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff s join admin_roles r on r.key = s.role_key
    where s.user_id = p_uid and s.active and ('*' = any (r.permissions) or p_perm = any (r.permissions)))
$$;
revoke all on function public.uid_has_perm(uuid, text) from public, anon, authenticated;
grant execute on function public.uid_has_perm(uuid, text) to service_role;

create or replace function public.has_perm(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$ select uid_has_perm(auth.uid(), p_perm) $$;

-- Approving a cash-out now needs the money.approve permission (before: any team profile). Otherwise unchanged.
create or replace function public.claim_cashout(p_id uuid, p_team uuid)
returns public.cash_outs
language plpgsql security definer set search_path = public as $$
declare co cash_outs; bal bigint;
begin
  if not uid_has_perm(p_team, 'money.approve') then raise exception 'not_allowed' using errcode = '42501'; end if;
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

-- ── 1. Money: read ──
create or replace function public.admin_money_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('money.read');
  return jsonb_build_object(
    'coins_outstanding',  (select coalesce(sum(amount), 0) from currency_transactions where currency = 'coins'),
    'diamonds_outstanding', (select coalesce(sum(amount), 0) from currency_transactions where currency = 'diamonds'),
    'diamonds_on_hold',   (select coalesce(sum(amount), 0) from currency_transactions where currency = 'diamonds' and amount > 0 and available_at > now()),
    'cash_outs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
        select status, currency, count(*) as n, sum(amount_minor) as amount_minor, sum(diamonds) as diamonds from cash_outs group by 1, 2 order by 1, 2) x),
    'lessons', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
        select currency,
          count(*) filter (where status = 'paid' and created_at >= date_trunc('day', now())) as today_n,
          coalesce(sum(price_minor) filter (where status = 'paid' and created_at >= date_trunc('day', now())), 0) as today_sales,
          coalesce(sum(platform_minor) filter (where status = 'paid' and created_at >= date_trunc('day', now())), 0) as today_ours,
          count(*) filter (where status = 'paid' and created_at > now() - interval '7 days') as week_n,
          coalesce(sum(price_minor) filter (where status = 'paid' and created_at > now() - interval '7 days'), 0) as week_sales,
          coalesce(sum(platform_minor) filter (where status = 'paid' and created_at > now() - interval '7 days'), 0) as week_ours,
          count(*) filter (where status = 'paid') as all_n,
          coalesce(sum(price_minor) filter (where status = 'paid'), 0) as all_sales,
          coalesce(sum(teacher_minor) filter (where status = 'paid'), 0) as all_teachers,
          coalesce(sum(platform_minor) filter (where status = 'paid'), 0) as all_ours,
          count(*) filter (where status = 'refunded') as refunded_n,
          count(*) filter (where store = 'test') as test_n
        from lesson_purchases group by currency order by currency) x),
    'teacher_money', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
        select currency, sum(amount_minor) as owed,
               coalesce(sum(amount_minor) filter (where amount_minor < 0 or available_at <= now()), 0) as ready,
               coalesce(sum(amount_minor) filter (where amount_minor > 0 and available_at > now()), 0) as on_hold
        from teacher_earnings group by currency order by currency) x),
    'teacher_payouts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
        select status, currency, count(*) as n, sum(amount_minor) as amount_minor from teacher_payouts group by 1, 2 order by 1, 2) x),
    'payout_accounts', (select jsonb_build_object('total', count(*), 'ready', count(*) filter (where payouts_enabled)) from payout_accounts),
    'test_payments_on', cfg('test_payments_on'));
end $$;

create or replace function public.admin_cashouts(p_open_only boolean default true) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('money.read');
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select c.id, c.user_id, c.diamonds, c.amount_minor, c.currency, c.status, c.failure, c.stripe_transfer_id, c.created_at, c.updated_at,
           p.display_name, p.username, p.country_code, c.user_id = auth.uid() as mine,
           coalesce((select pa.payouts_enabled from payout_accounts pa where pa.user_id = c.user_id), false) as payout_ready,
           (select coalesce(sum(t.amount), 0) from currency_transactions t where t.user_id = c.user_id and t.currency = 'diamonds') as diamonds_balance,
           (select count(*) from cash_outs o where o.user_id = c.user_id and o.status in ('sent','paid')) as earlier_paid
    from cash_outs c join profiles p on p.id = c.user_id
    where not coalesce(p_open_only, true) or c.status in ('requested','review','sending')
    order by c.created_at desc limit 200) x);
end $$;

create or replace function public.admin_teacher_money() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('money.read');
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.owed desc, x.display_name), '[]'::jsonb) from (
    select p.id, p.display_name, p.username, p.country_code, p.is_teacher,
           coalesce((select e.currency from teacher_earnings e where e.teacher_id = p.id order by e.id desc limit 1), cfg('earnings_currency') #>> '{}') as currency,
           (select coalesce(sum(e.amount_minor), 0) from teacher_earnings e where e.teacher_id = p.id) as owed,
           (select coalesce(sum(e.amount_minor) filter (where e.amount_minor < 0 or e.available_at <= now()), 0) from teacher_earnings e where e.teacher_id = p.id) as ready,
           (select count(*) from lesson_purchases l where l.teacher_id = p.id and l.status = 'paid') as lessons_sold,
           (select coalesce(sum(t.amount_minor), 0) from teacher_payouts t where t.teacher_id = p.id and t.status in ('sent','paid')) as sent,
           (select max(t.created_at) from teacher_payouts t where t.teacher_id = p.id and t.status in ('sent','paid')) as last_sent_at,
           (select count(*) from teacher_payouts t where t.teacher_id = p.id and t.status in ('failed','payout_failed','sending')) as problems,
           pa.user_id is not null as has_payout_account, coalesce(pa.payouts_enabled, false) as payout_ready,
           coalesce(pa.details_submitted, false) as details_submitted, pa.payout_interval, pa.country as payout_country
    from profiles p left join payout_accounts pa on pa.user_id = p.id
    where p.is_teacher or exists (select 1 from teacher_earnings e where e.teacher_id = p.id)) x);
end $$;

create or replace function public.admin_teacher_payouts(p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('money.read');
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select t.id, t.teacher_id, t.amount_minor, t.currency, t.status, t.failure, t.stripe_transfer_id, t.created_at, t.updated_at, p.display_name, p.username
    from teacher_payouts t join profiles p on p.id = t.teacher_id order by t.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x);
end $$;

create or replace function public.admin_lesson_sales(p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('money.read');
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select l.id, l.created_at, l.store, l.status, l.lesson_ref, l.price_minor, l.teacher_minor, l.platform_minor, l.currency,
           t.display_name as teacher_name, t.username as teacher_username, s.display_name as student_name, s.username as student_username
    from lesson_purchases l join profiles t on t.id = l.teacher_id left join profiles s on s.id = l.student_id
    order by l.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x);
end $$;

-- ── 2. Money: decline a cash-out (the Diamonds go back to the person, once) ──
create or replace function public.admin_cashout_decline(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare co cash_outs; why text := btrim(coalesce(p_reason, ''));
begin
  perform need_perm('money.approve');
  if length(why) < 5 then raise exception 'reason_required'; end if;
  select * into co from cash_outs where id = p_id for update;
  if co.id is null or co.status not in ('requested','review') then raise exception 'not_in_review'; end if;
  if co.user_id = auth.uid() then raise exception 'not_your_own'; end if;
  update cash_outs set status = 'cancelled', failure = left('Declined by the team: ' || why, 200), updated_at = now() where id = p_id;
  insert into currency_transactions (user_id, currency, amount, kind, ref, idempotency_key)
    values (co.user_id, 'diamonds', co.diamonds, 'cashout_return', co.id::text, 'cashout_return:' || co.id)
    on conflict (idempotency_key) do nothing;
end $$;

-- Who may do what: suspending = users.write or moderation.act (admins, owners, moderators); plan / teacher = users.write.
-- ── 3. Users: suspension (enforced by the sign-in system itself, so it works with every app version) ──
alter table public.profiles add column if not exists suspended boolean not null default false;

create table if not exists public.user_suspensions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  reason     text not null,
  until      timestamptz,                     -- null = until lifted by the team
  created_by uuid, created_at timestamptz not null default now(),
  lifted_by  uuid, lifted_at timestamptz, lift_note text
);
create index if not exists user_suspensions_user on public.user_suspensions (user_id, created_at desc);
alter table public.user_suspensions enable row level security;   -- no policies: only through the functions below
revoke all on public.user_suspensions from anon, authenticated;

-- suspended people disappear for everyone else (they still see their own profile)
drop policy if exists "finished profiles are visible; you always see yours" on public.profiles;
create policy "finished profiles are visible; you always see yours" on public.profiles for select to authenticated
  using ((signup_done and not suspended) or id = auth.uid());

-- same guard as before + nobody can lift their own suspension
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.plan is distinct from old.plan
       or new.is_teacher is distinct from old.is_teacher
       or new.role is distinct from old.role
       or new.suspended is distinct from old.suspended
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

create or replace function public.admin_user_suspend(p_id uuid, p_reason text, p_days int default null) returns void
language plpgsql security definer set search_path = public, auth as $$
declare why text := btrim(coalesce(p_reason, '')); till timestamptz;
begin
  if not (has_perm('users.write') or has_perm('moderation.act')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if length(why) < 5 then raise exception 'reason_required'; end if;
  if p_id = auth.uid() then raise exception 'not_yourself'; end if;
  if not exists (select 1 from auth.users where id = p_id) then raise exception 'no_such_user'; end if;
  if is_team(p_id) then raise exception 'is_staff'; end if;      -- remove their team access first
  if p_days is not null and p_days not between 1 and 3650 then raise exception 'bad_days'; end if;
  if exists (select 1 from user_suspensions where user_id = p_id and lifted_at is null and (until is null or until > now())) then raise exception 'already_suspended'; end if;
  till := case when p_days is null then null else now() + make_interval(days => p_days) end;
  insert into user_suspensions (user_id, reason, until, created_by) values (p_id, why, till, auth.uid());
  update auth.users set banned_until = coalesce(till, now() + interval '100 years') where id = p_id;   -- no new sign-in, no session renewal
  delete from auth.sessions where user_id = p_id;                                                      -- signed out everywhere
  update profiles set suspended = true where id = p_id;
  perform audit_write('user.suspended', p_id::text, null, jsonb_build_object('reason', why, 'until', till));
end $$;

create or replace function public.admin_user_unsuspend(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare why text := btrim(coalesce(p_note, ''));
begin
  if not (has_perm('users.write') or has_perm('moderation.act')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if length(why) < 5 then raise exception 'reason_required'; end if;
  update user_suspensions set lifted_at = now(), lifted_by = auth.uid(), lift_note = why where user_id = p_id and lifted_at is null;
  if not found then raise exception 'not_suspended'; end if;
  update auth.users set banned_until = null where id = p_id;
  update profiles set suspended = false where id = p_id;
  perform audit_write('user.unsuspended', p_id::text, null, jsonb_build_object('note', why));
end $$;

-- a timed suspension that has run out: the sign-in system lets them back by itself; this puts the profile back too
create or replace function public.suspensions_expire() returns void
language sql security definer set search_path = public as $$
  update profiles p set suspended = false where p.suspended
    and not exists (select 1 from user_suspensions s where s.user_id = p.id and s.lifted_at is null and (s.until is null or s.until > now()))
$$;
revoke all on function public.suspensions_expire() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'suspensions-expire';
select cron.schedule('suspensions-expire', '*/10 * * * *', $job$ select public.suspensions_expire(); $job$);

-- ── 4. Users: plan and teacher status set by the team (each needs a reason; both are in the audit log) ──
create or replace function public.admin_user_set(p_id uuid, p_field text, p_value text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare why text := btrim(coalesce(p_reason, ''));
begin
  perform need_perm('users.write');
  if length(why) < 5 then raise exception 'reason_required'; end if;
  if not exists (select 1 from profiles where id = p_id and signup_done) then raise exception 'no_profile'; end if;
  if p_field = 'plan' then
    if p_value not in ('standard','plus','infinity') then raise exception 'bad_value'; end if;
    update profiles set plan = p_value where id = p_id and plan is distinct from p_value;
  elsif p_field = 'is_teacher' then
    if p_value not in ('true','false') then raise exception 'bad_value'; end if;
    update profiles set is_teacher = p_value::boolean where id = p_id and is_teacher is distinct from p_value::boolean;
  else raise exception 'bad_field'; end if;
  if not found then raise exception 'no_change'; end if;
  perform audit_write('user.' || p_field || '.reason', p_id::text, null, jsonb_build_object('value', p_value, 'reason', why));
end $$;

-- ── 5. Users: one person's full picture ──
create or replace function public.admin_user(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare res jsonb; money boolean := has_perm('money.read');
begin
  perform need_perm('users.read');
  select jsonb_build_object(
    'id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at, 'email_confirmed', u.email_confirmed_at is not null,
    'sign_in_with', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb), 'banned_until', u.banned_until,
    'is_staff', is_team(u.id),
    'profile', (select to_jsonb(p) - 'details' || jsonb_build_object('details', p.details, 'age', extract(year from age(current_date, (select birthdate from profile_private pp where pp.id = p.id)))::int)
                from profiles p where p.id = u.id),
    'languages', (select coalesce(jsonb_agg(jsonb_build_object('code', l.language_code, 'kind', l.kind, 'level', l.level) order by l.kind desc), '[]'::jsonb) from user_languages l where l.user_id = u.id),
    'suspensions', (select coalesce(jsonb_agg(jsonb_build_object('reason', s.reason, 'until', s.until, 'created_at', s.created_at, 'lifted_at', s.lifted_at, 'lift_note', s.lift_note,
                      'by', (select email from staff where user_id = s.created_by), 'active', s.lifted_at is null and (s.until is null or s.until > now())) order by s.created_at desc), '[]'::jsonb)
                    from user_suspensions s where s.user_id = u.id),
    'history', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) from (
                  select a.at, a.action, a.before, a.after, coalesce((select s.email from staff s where s.user_id = a.actor), a.actor_kind) as who
                  from admin_audit_log a where a.target = u.id::text order by a.id desc limit 30) h),
    'money', case when money then jsonb_build_object(
        'coins', (select coalesce(sum(amount), 0) from currency_transactions t where t.user_id = u.id and t.currency = 'coins'),
        'diamonds', (select coalesce(sum(amount), 0) from currency_transactions t where t.user_id = u.id and t.currency = 'diamonds'),
        'diamonds_on_hold', (select coalesce(sum(amount), 0) from currency_transactions t where t.user_id = u.id and t.currency = 'diamonds' and amount > 0 and available_at > now()),
        'payout_account', (select jsonb_build_object('ready', pa.payouts_enabled, 'details_submitted', pa.details_submitted, 'country', pa.country, 'interval', pa.payout_interval) from payout_accounts pa where pa.user_id = u.id),
        'cash_outs', (select count(*) from cash_outs c where c.user_id = u.id),
        'teacher_owed', (select coalesce(sum(amount_minor), 0) from teacher_earnings e where e.teacher_id = u.id),
        'ledger', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
            select t.created_at, t.currency, t.amount, t.kind, t.ref from currency_transactions t where t.user_id = u.id order by t.id desc limit 30) x)) end
  ) into res from auth.users u where u.id = p_id;
  if res is null then raise exception 'no_such_user'; end if;
  return res;
end $$;

-- the user list now also says who is suspended
create or replace function public.admin_users(p_search text default null, p_limit int default 25, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare q text := lower(btrim(coalesce(p_search, ''))); res jsonb;
begin
  perform need_perm('users.read');
  with m as (
    select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, p.username, p.display_name, p.country_code, p.plan,
           coalesce(p.is_teacher, false) as is_teacher, coalesce(p.signup_done, false) as signup_done, p.avatar_url, coalesce(p.role, 'user') as role,
           (u.banned_until is not null and u.banned_until > now()) as suspended
    from auth.users u left join profiles p on p.id = u.id
    where q = '' or position(q in lower(coalesce(u.email::text, ''))) > 0 or position(q in lower(coalesce(p.username, ''))) > 0
       or position(q in lower(coalesce(p.display_name, ''))) > 0)
  select jsonb_build_object('total', (select count(*) from m),
    'rows', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from m order by created_at desc
       limit least(greatest(coalesce(p_limit, 25), 1), 100) offset greatest(coalesce(p_offset, 0), 0)) x), '[]'::jsonb)) into res;
  return res;
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_money_overview()','admin_cashouts(boolean)','admin_teacher_money()','admin_teacher_payouts(int)','admin_lesson_sales(int)',
     'admin_cashout_decline(uuid,text)','admin_user_suspend(uuid,text,int)','admin_user_unsuspend(uuid,text)','admin_user_set(uuid,text,text,text)','admin_user(uuid)','admin_users(text,int,int)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;
