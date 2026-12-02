-- Admin foundation (founder rule 11, 2 Dec 2026): app and admin website grow together.
-- 1. who is staff  2. an audit log written by the database itself (can't be skipped by any app or function)

create or replace function public.is_team(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = p_uid and role in ('team','admin'))
$$;
revoke all on function public.is_team(uuid) from public, anon; grant execute on function public.is_team(uuid) to authenticated, service_role;

create table if not exists public.admin_audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor      uuid,                 -- the person (null = server job / Stripe / database owner)
  actor_kind text not null,        -- 'user' | 'team' | 'server'
  action     text not null,        -- e.g. 'app_config.update', 'cash_out.status', 'profile.role'
  target     text,                 -- key or row id
  before     jsonb,
  after      jsonb
);
create index if not exists admin_audit_log_at on public.admin_audit_log (at desc);
create index if not exists admin_audit_log_target on public.admin_audit_log (action, target);
alter table public.admin_audit_log enable row level security;
drop policy if exists "team reads the audit log" on public.admin_audit_log;
create policy "team reads the audit log" on public.admin_audit_log for select to authenticated using (public.is_team());
grant select on public.admin_audit_log to authenticated;
-- nobody can edit or delete history (not even the team); only the triggers below write to it
revoke insert, update, delete on public.admin_audit_log from authenticated, anon;

create or replace function public.audit_write(p_action text, p_target text, p_before jsonb, p_after jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  insert into admin_audit_log (actor, actor_kind, action, target, before, after)
  values (uid, case when uid is null then 'server' when is_team(uid) then 'team' else 'user' end, p_action, p_target, p_before, p_after);
end $$;
revoke all on function public.audit_write(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.audit_write(text, text, jsonb, jsonb) to service_role;

-- every change to a remote setting (prices, limits, switches)
create or replace function public.audit_app_config() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform audit_write('app_config.' || lower(tg_op), coalesce(new.key, old.key),
    case when tg_op = 'INSERT' then null else jsonb_build_object('value', old.value) end,
    case when tg_op = 'DELETE' then null else jsonb_build_object('value', new.value) end);
  return coalesce(new, old);
end $$;
drop trigger if exists audit_app_config on public.app_config;
create trigger audit_app_config after insert or update or delete on public.app_config for each row execute function public.audit_app_config();

-- staff role, teacher status and plan changes
create or replace function public.audit_profile_powers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then perform audit_write('profile.role', new.id::text, jsonb_build_object('role', old.role), jsonb_build_object('role', new.role)); end if;
  if new.is_teacher is distinct from old.is_teacher then perform audit_write('profile.teacher', new.id::text, jsonb_build_object('is_teacher', old.is_teacher), jsonb_build_object('is_teacher', new.is_teacher)); end if;
  if new.plan is distinct from old.plan then perform audit_write('profile.plan', new.id::text, jsonb_build_object('plan', old.plan), jsonb_build_object('plan', new.plan)); end if;
  return new;
end $$;
drop trigger if exists audit_profile_powers on public.profiles;
create trigger audit_profile_powers after update on public.profiles for each row execute function public.audit_profile_powers();

-- money status changes (cash-outs, teacher payouts)
create or replace function public.audit_money_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform audit_write(tg_table_name || '.created', new.id::text, null, jsonb_build_object('status', new.status, 'amount_minor', new.amount_minor, 'currency', new.currency));
  elsif new.status is distinct from old.status then
    perform audit_write(tg_table_name || '.status', new.id::text, jsonb_build_object('status', old.status), jsonb_build_object('status', new.status, 'failure', new.failure));
  end if;
  return new;
end $$;
drop trigger if exists audit_cash_outs on public.cash_outs;
create trigger audit_cash_outs after insert or update on public.cash_outs for each row execute function public.audit_money_status();
drop trigger if exists audit_teacher_payouts on public.teacher_payouts;
create trigger audit_teacher_payouts after insert or update on public.teacher_payouts for each row execute function public.audit_money_status();
