-- Admin website foundation (2 Dec 2026): who is staff, what each staff role may do, and the server functions
-- the admin website calls. The website holds no secret key: every function below checks the caller's permission itself.
--
-- staff          = the people allowed into the admin website, by email (added by an owner; linked to their account at first sign-in)
-- admin_roles    = named sets of permissions (owner, admin, finance, moderator, support, editor, translator, analyst)
-- has_perm('x')  = the one check used by every admin function and policy

-- ── 1. Roles and permissions ──
create table if not exists public.admin_roles (
  key         text primary key check (key ~ '^[a-z_]{2,30}$'),
  label       text not null,
  about       text not null default '',
  permissions text[] not null default '{}',     -- '*' = everything
  sort        int not null default 100
);
alter table public.admin_roles enable row level security;   -- no policies: read only through admin_roles_list()

insert into public.admin_roles (key, label, about, permissions, sort) values
  ('owner',      'Owner',       'Everything, including who is on the team.', '{*}', 1),
  ('admin',      'Admin',       'Everything except managing the team.',
     '{audit.read,config.read,config.write,users.read,users.write,money.read,money.approve,moderation.read,moderation.act,support.read,support.act,content.read,content.edit,website.read,website.edit,website.publish,website.translate,analytics.read}', 2),
  ('finance',    'Finance',     'Payouts, cash-outs and money reports.', '{money.read,money.approve,users.read,audit.read,analytics.read}', 3),
  ('moderator',  'Moderator',   'Reports, content review and account actions.', '{moderation.read,moderation.act,users.read}', 4),
  ('support',    'Support',     'User look-up and customer enquiries.', '{support.read,support.act,users.read}', 5),
  ('editor',     'Editor',      'Public website and in-app content.', '{website.read,website.edit,website.publish,content.read,content.edit}', 6),
  ('translator', 'Translator',  'Translations of website content.', '{website.read,website.translate}', 7),
  ('analyst',    'Analyst',     'Read-only numbers.', '{analytics.read}', 8)
on conflict (key) do nothing;

-- ── 2. Staff ──
create table if not exists public.staff (
  id           uuid primary key default gen_random_uuid(),
  email        text not null unique check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  user_id      uuid unique references auth.users (id) on delete set null,   -- filled in at their first sign-in
  role_key     text not null references public.admin_roles (key),
  active       boolean not null default true,
  added_by     uuid,
  added_at     timestamptz not null default now(),
  last_seen_at timestamptz
);
alter table public.staff enable row level security;          -- no policies: only the functions below touch it
revoke all on public.staff, public.admin_roles from anon, authenticated;

-- staff = an active staff row, or (as before) a team/admin role on the profile
create or replace function public.is_team(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = p_uid and active)
      or exists (select 1 from profiles where id = p_uid and role in ('team','admin'))
$$;

create or replace function public.has_perm(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff s join admin_roles r on r.key = s.role_key
    where s.user_id = auth.uid() and s.active and ('*' = any (r.permissions) or p_perm = any (r.permissions)))
$$;
revoke all on function public.has_perm(text) from public, anon; grant execute on function public.has_perm(text) to authenticated, service_role;

create or replace function public.need_perm(p_perm text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not has_perm(p_perm) then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;
revoke all on function public.need_perm(text) from public, anon, authenticated;

-- keeps profiles.role in step with staff (the payouts function and older rules read profiles.role)
create or replace function public.staff_sync_profile(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare want text;
begin
  if p_uid is null then return; end if;
  select case when s.role_key in ('owner','admin') then 'admin' else 'team' end into want from staff s where s.user_id = p_uid and s.active;
  update profiles set role = coalesce(want, 'user') where id = p_uid and role is distinct from coalesce(want, 'user');
end $$;
revoke all on function public.staff_sync_profile(uuid) from public, anon, authenticated;

create or replace function public.staff_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform audit_write('staff.added', new.email, null, jsonb_build_object('role', new.role_key, 'active', new.active));
  elsif new.role_key is distinct from old.role_key or new.active is distinct from old.active then
    perform audit_write('staff.changed', new.email, jsonb_build_object('role', old.role_key, 'active', old.active), jsonb_build_object('role', new.role_key, 'active', new.active));
  end if;
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then perform staff_sync_profile(old.user_id); end if;
  perform staff_sync_profile(new.user_id);
  return new;
end $$;
drop trigger if exists staff_changed on public.staff;
create trigger staff_changed after insert or update on public.staff for each row execute function public.staff_changed();

-- ── 3. What the admin website calls ──

-- Who am I? Links the staff row to this account the first time (the email must be confirmed by Supabase).
-- Returns null for anyone who is not active staff: the website then shows "not authorised" and nothing else.
create or replace function public.admin_me() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid(); em text; s staff; first_link boolean := false;
begin
  if uid is null then return null; end if;
  select lower(u.email) into em from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  select * into s from staff where user_id = uid;
  if s.id is null and em is not null then
    update staff set user_id = uid where email = em and user_id is null returning * into s;
    first_link := s.id is not null;
  end if;
  if s.id is null or not s.active then return null; end if;
  if first_link then perform audit_write('staff.linked', s.email, null, null); end if;
  update staff set last_seen_at = now() where id = s.id and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
  perform staff_sync_profile(uid);
  return (select jsonb_build_object('email', s.email, 'role', r.key, 'role_label', r.label, 'permissions', to_jsonb(r.permissions),
                                    'display_name', (select display_name from profiles where id = uid))
          from admin_roles r where r.key = s.role_key);
end $$;

-- written once per sign-in on the admin website
create or replace function public.admin_signed_in() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team() then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform audit_write('admin.sign_in', (select email from staff where user_id = auth.uid()), null, null);
end $$;

create or replace function public.admin_roles_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_team() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.sort), '[]'::jsonb) from admin_roles r);
end $$;

create or replace function public.admin_staff_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('staff.manage');
  return (select coalesce(jsonb_agg(jsonb_build_object('email', s.email, 'role', s.role_key, 'active', s.active, 'linked', s.user_id is not null,
            'added_at', s.added_at, 'last_seen_at', s.last_seen_at, 'me', s.user_id = auth.uid(),
            'display_name', (select display_name from profiles p where p.id = s.user_id)) order by s.added_at), '[]'::jsonb) from staff s);
end $$;

-- Add a team member, or change their role / switch their access on or off.
-- Rules: you can't change your own access; only an owner can give or take the owner role; one active owner must remain.
create or replace function public.admin_staff_save(p_email text, p_role text, p_active boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare em text := lower(btrim(p_email)); me staff; cur staff;
begin
  perform need_perm('staff.manage');
  select * into me from staff where user_id = auth.uid();
  if not exists (select 1 from admin_roles where key = p_role) then raise exception 'unknown_role'; end if;
  select * into cur from staff where email = em for update;
  if cur.id = me.id then raise exception 'not_yourself'; end if;
  if (p_role = 'owner' or cur.role_key = 'owner') and me.role_key <> 'owner' then raise exception 'owner_only'; end if;
  if cur.id is null then
    insert into staff (email, role_key, active, added_by) values (em, p_role, coalesce(p_active, true), auth.uid());
  else
    update staff set role_key = p_role, active = coalesce(p_active, true) where id = cur.id;
  end if;
  if not exists (select 1 from staff where role_key = 'owner' and active) then raise exception 'last_owner'; end if;
  return admin_staff_list();
end $$;

-- Change one setting. Only keys that already exist (a new setting is development work). The trigger writes the audit line.
create or replace function public.admin_config_set(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform need_perm('config.write');
  if p_value is null then raise exception 'value_required'; end if;
  update app_config set value = p_value, updated_at = now() where key = p_key;
  if not found then raise exception 'unknown_key'; end if;
end $$;

create or replace function public.admin_audit(p_limit int default 50, p_before bigint default null, p_action text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('audit.read');
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select a.id, a.at, a.actor_kind, a.action, a.target, a.before, a.after,
           coalesce((select s.email from staff s where s.user_id = a.actor), (select '@' || p.username from profiles p where p.id = a.actor)) as actor_name
    from admin_audit_log a
    where (p_before is null or a.id < p_before) and (p_action is null or p_action = '' or a.action like p_action || '%')
    order by a.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x);
end $$;

-- Accounts (finished or not), newest first, with a simple search over email, @username and name.
create or replace function public.admin_users(p_search text default null, p_limit int default 25, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare q text := lower(btrim(coalesce(p_search, ''))); res jsonb;
begin
  perform need_perm('users.read');
  with m as (
    select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, p.username, p.display_name, p.country_code, p.plan,
           coalesce(p.is_teacher, false) as is_teacher, coalesce(p.signup_done, false) as signup_done, p.avatar_url, coalesce(p.role, 'user') as role
    from auth.users u left join profiles p on p.id = u.id
    where q = '' or position(q in lower(coalesce(u.email::text, ''))) > 0 or position(q in lower(coalesce(p.username, ''))) > 0
       or position(q in lower(coalesce(p.display_name, ''))) > 0)
  select jsonb_build_object('total', (select count(*) from m),
    'rows', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from m order by created_at desc
       limit least(greatest(coalesce(p_limit, 25), 1), 100) offset greatest(coalesce(p_offset, 0), 0)) x), '[]'::jsonb)) into res;
  return res;
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_team() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts',          (select count(*) from auth.users),
    'finished_signups',  (select count(*) from profiles where signup_done),
    'new_7d',            (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'teachers',          (select count(*) from profiles where is_teacher),
    'plus_infinity',     (select count(*) from profiles where plan <> 'standard'),
    'cashouts_waiting',  case when has_perm('money.read') then (select count(*) from cash_outs where status in ('requested','review','sending')) end,
    'team',              (select count(*) from staff where active),
    'test_payments_on',  cfg('test_payments_on'));
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_me()','admin_signed_in()','admin_roles_list()','admin_staff_list()','admin_staff_save(text,text,boolean)',
                           'admin_config_set(text,jsonb)','admin_audit(int,bigint,text)','admin_users(text,int,int)','admin_overview()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;

-- ── 4. Team members who only use the admin website never get "finish your sign-up" reminder emails ──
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
    and not exists (select 1 from public.staff s where s.email = lower(u.email::text))
    and coalesce(r.sent_count, 0) < jsonb_array_length(cfg('signup_reminder_hours'))
    and u.created_at <= now() - make_interval(hours => (cfg('signup_reminder_hours') ->> coalesce(r.sent_count, 0))::int)
    and (r.last_sent_at is null or r.last_sent_at < now() - interval '24 hours')
    and u.created_at > now() - interval '14 days'
  limit 200
$$;
revoke all on function public.unfinished_signups() from public, anon, authenticated;
grant execute on function public.unfinished_signups() to service_role;
