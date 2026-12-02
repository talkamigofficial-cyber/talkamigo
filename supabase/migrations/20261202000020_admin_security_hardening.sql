-- Security review, 2 Dec 2026 (docs/features/admin-security-review.md).
-- 1. Two-step sign-in is compulsory for the whole team.
-- 2. Sensitive actions (money, prices, settings, team access, plans) need an authenticator code typed in the last few minutes.
-- 3. The audit log needs the audit permission (and the second step), not just "is on the team".
-- 4. Leftover database rights that nobody needs are removed.

-- ── 1. compulsory two-step ────────────────────────────────────────────────────────────────────────────────────────
insert into app_config (key, value) values ('admin_two_step_required', 'true'::jsonb)
  on conflict (key) do update set value = 'true'::jsonb, updated_at = now();
insert into app_config (key, value) values ('admin_recheck_seconds', '600'::jsonb) on conflict (key) do nothing;

-- ── 2. a fresh authenticator code for sensitive actions ───────────────────────────────────────────────────────────
-- How many seconds ago this session last passed the authenticator-app step (null = never).
create or replace function two_step_age() returns int language sql stable set search_path = public as $$
  select case when coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' and jsonb_typeof(auth.jwt() -> 'amr') = 'array' then
    (select extract(epoch from now())::int - max((e ->> 'timestamp')::bigint)::int
       from jsonb_array_elements(auth.jwt() -> 'amr') e where e ->> 'method' in ('totp', 'mfa/totp')) end
$$;
create or replace function two_step_fresh() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(two_step_age() <= greatest(60, least(3600, coalesce((select (value #>> '{}')::int from app_config where key = 'admin_recheck_seconds'), 600))), false)
$$;
create or replace function need_recent_code() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not two_step_fresh() then raise exception 'fresh_code_needed' using errcode = '42501'; end if;
end $$;
revoke all on function two_step_age(), two_step_fresh(), need_recent_code() from public, anon;
grant execute on function two_step_age(), two_step_fresh(), need_recent_code() to authenticated, service_role;

-- Add the check to every sensitive action, right after its permission check (the permission is still checked first).
do $$
declare r record; def text; mark text; n int := 0;
begin
  for r in select * from (values
      ('admin_cashout_decline(uuid,text)', 'perform need_perm(''money.approve'');'),
      ('admin_catalog_save(text,jsonb)',   'perform need_perm(''config.write'');'),
      ('admin_config_set(text,jsonb)',     'perform need_perm(''config.write'');'),
      ('admin_staff_save(text,text,boolean)', 'perform need_perm(''staff.manage'');'),
      ('admin_two_step_reset(text)',       'perform need_perm(''staff.manage'');'),
      ('admin_user_set(uuid,text,text,text)', 'perform need_perm(''users.write'');')) as t(fn, mark)
  loop
    def := pg_get_functiondef(r.fn::regprocedure);
    if position('need_recent_code()' in def) > 0 then continue; end if;
    if position(r.mark in def) = 0 then raise exception 'hardening: % has no permission check to attach to', r.fn; end if;
    execute replace(def, r.mark, r.mark || ' perform need_recent_code();');
    n := n + 1;
  end loop;
  raise notice 'hardened % functions', n;
end $$;

-- Settings that control the admin website's own security can only be changed by an owner.
do $$
declare def text := pg_get_functiondef('admin_config_set(text,jsonb)'::regprocedure);
begin
  if position('admin\_%' in def) = 0 then
    execute replace(def, 'if p_value is null then', 'if p_key like ''admin\_%'' then perform need_perm(''staff.manage''); end if;' || E'\n  if p_value is null then');
  end if;
end $$;

-- ── 3. audit log: permission + second step, not just "on the team" ────────────────────────────────────────────────
drop policy if exists "team reads the audit log" on admin_audit_log;
drop policy if exists "audit readers read the audit log" on admin_audit_log;
create policy "audit readers read the audit log" on admin_audit_log for select to authenticated using (has_perm('audit.read'));

-- ── 4. remove rights nobody needs ─────────────────────────────────────────────────────────────────────────────────
-- Trigger functions run by themselves; no visitor or signed-in person should be able to call them.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
-- helper that takes any person's id: only the server itself may ask about someone else
revoke all on function is_team(uuid) from public, anon;

-- ── 5. "on the team" is not enough: the second step must be passed too ────────────────────────────────────────────
-- (found by the security test: the overview numbers could be read with only the email code)
create or replace function team_in() returns boolean language sql stable security definer set search_path = public as $$
  select is_team() and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' or not uid_needs_two_step(auth.uid()))
$$;
revoke all on function team_in() from public, anon;
grant execute on function team_in() to authenticated, service_role;
do $$
declare fn text; def text;
begin
  foreach fn in array array['admin_overview()', 'admin_roles_list()', 'admin_signed_in()'] loop
    def := pg_get_functiondef(fn::regprocedure);
    if position('is_team()' in def) = 0 then raise exception 'hardening: % has no team check', fn; end if;
    execute replace(def, 'is_team()', 'team_in()');
  end loop;
end $$;
drop policy if exists "team reads all plans" on plans;
drop policy if exists "team reads all gifts" on gifts;
drop policy if exists "team reads all coin packs" on coin_packs;
create policy "team reads all plans" on plans for select to authenticated using (team_in());
create policy "team reads all gifts" on gifts for select to authenticated using (team_in());
create policy "team reads all coin packs" on coin_packs for select to authenticated using (team_in());
