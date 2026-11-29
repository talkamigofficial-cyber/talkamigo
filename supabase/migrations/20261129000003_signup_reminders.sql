-- Reminder emails for unfinished sign-ups (founder, 29 Nov 2026). Free: Supabase scheduled job + Brevo free plan.
-- Someone who got their code (has an account) but never finished sign-up (no profile, or no languages yet) gets at most
-- 2 short reminders: ~1 day and ~3 days after starting. Nothing is sent once they finish, or after they opt out.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.signup_reminders (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  sent_count   int not null default 0,
  last_sent_at timestamptz,
  opted_out    boolean not null default false
);
alter table public.signup_reminders enable row level security;   -- no policies: only the server job reads/writes it

insert into public.app_config (key, value) values
  ('signup_reminder_hours', '[24, 72]'),   -- when the 1st and 2nd reminder go out, in hours after starting
  ('signup_reminders_on',   'true')
on conflict (key) do nothing;

-- Who needs a reminder now (used only by the server job, never by the app)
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
    and (not exists (select 1 from public.profiles p where p.id = u.id)
         or not exists (select 1 from public.user_languages l where l.user_id = u.id and l.kind = 'learning'))
    and coalesce(r.sent_count, 0) < jsonb_array_length(cfg('signup_reminder_hours'))
    and u.created_at <= now() - make_interval(hours => (cfg('signup_reminder_hours') ->> coalesce(r.sent_count, 0))::int)
    and u.created_at > now() - interval '14 days'
  limit 200
$$;
revoke all on function public.unfinished_signups() from public, anon, authenticated;
grant execute on function public.unfinished_signups() to service_role;
