-- Admin website, part 5 (2 Dec 2026): two-step sign-in (authenticator app) for the team.
-- Once a team member has set it up, the server refuses every admin action from a session that has not passed the second step.
-- The setting admin_two_step_required (off by default) makes it compulsory for everyone on the team.
insert into public.app_config (key, value) values ('admin_two_step_required', 'false') on conflict (key) do nothing;

create or replace function public.uid_needs_two_step(p_uid uuid) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select value = 'true'::jsonb from app_config where key = 'admin_two_step_required'), false)
      or exists (select 1 from auth.mfa_factors f where f.user_id = p_uid and f.status = 'verified')
$$;
revoke all on function public.uid_needs_two_step(uuid) from public, anon, authenticated;
grant execute on function public.uid_needs_two_step(uuid) to service_role;

create or replace function public.has_perm(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select uid_has_perm(auth.uid(), p_perm)
     and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' or not uid_needs_two_step(auth.uid()))
$$;

-- what the sign-in screen needs to know (works before the second step)
create or replace function public.admin_two_step() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select case when is_team() then jsonb_build_object(
    'enrolled', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'),
    'required', uid_needs_two_step(auth.uid()),
    'passed', coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') end
$$;
revoke all on function public.admin_two_step() from public, anon;
grant execute on function public.admin_two_step() to authenticated;

-- a team member lost their phone: someone who manages the team removes their second step so they can set it up again
create or replace function public.admin_two_step_reset(p_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare s staff;
begin
  perform need_perm('staff.manage');
  select * into s from staff where email = lower(btrim(p_email));
  if s.email is null or s.user_id is null then raise exception 'not_found'; end if;
  if s.user_id = auth.uid() then raise exception 'not_yourself'; end if;
  if s.role_key = 'owner' and not has_perm('*') then raise exception 'owner_only'; end if;
  delete from auth.mfa_factors where user_id = s.user_id;
  delete from auth.sessions where user_id = s.user_id;
  perform audit_write('staff.two_step_reset', s.email, null, null);
end $$;
revoke all on function public.admin_two_step_reset(text) from public, anon;
grant execute on function public.admin_two_step_reset(text) to authenticated;

-- the team list also says who has set up the second step
create or replace function public.admin_staff_list() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform need_perm('staff.manage');
  return (select coalesce(jsonb_agg(jsonb_build_object('email', s.email, 'role', s.role_key, 'active', s.active, 'linked', s.user_id is not null,
            'added_at', s.added_at, 'last_seen_at', s.last_seen_at, 'me', s.user_id = auth.uid(),
            'two_step', exists (select 1 from auth.mfa_factors f where f.user_id = s.user_id and f.status = 'verified'),
            'display_name', (select display_name from profiles p where p.id = s.user_id)) order by s.added_at), '[]'::jsonb) from staff s);
end $$;
