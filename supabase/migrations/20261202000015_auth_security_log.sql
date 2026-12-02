-- Security (founder: "secure everything", 2 Dec 2026), after an unexpected authenticator (TOTP) was added to the founder's account.
-- Every login and every change of sign-in security goes into admin_audit_log (team-readable, nobody can edit).
create or replace function public.audit_auth_session() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  insert into public.admin_audit_log (actor, actor_kind, action, target, before, after)
  values (new.user_id, 'user', 'auth.login', new.user_id::text, null,
          jsonb_build_object('ip', host(new.ip), 'device', left(coalesce(new.user_agent, ''), 160), 'level', new.aal));
  return new;
exception when others then return new;   -- a logging problem must never block a login
end $$;
drop trigger if exists audit_auth_session on auth.sessions;
create trigger audit_auth_session after insert on auth.sessions for each row execute function public.audit_auth_session();

create or replace function public.audit_auth_factor() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  insert into public.admin_audit_log (actor, actor_kind, action, target, before, after)
  values (coalesce(new.user_id, old.user_id), 'user', 'auth.factor.' || lower(tg_op), coalesce(new.user_id, old.user_id)::text,
          case when tg_op = 'INSERT' then null else jsonb_build_object('type', old.factor_type, 'status', old.status) end,
          case when tg_op = 'DELETE' then null else jsonb_build_object('type', new.factor_type, 'status', new.status) end);
  return coalesce(new, old);
exception when others then return coalesce(new, old);
end $$;
drop trigger if exists audit_auth_factor on auth.mfa_factors;
create trigger audit_auth_factor after insert or update or delete on auth.mfa_factors for each row execute function public.audit_auth_factor();
