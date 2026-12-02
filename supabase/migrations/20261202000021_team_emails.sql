-- Emails from the team to a member (or to someone who wrote through the website), sent from the admin website.
--   admin_email_templates = the ready-written messages the team starts from (texts live here, not in code).
--   admin_emails          = every email sent: who sent it, to whom, the exact words. The audit log gets a line too.
-- Sending itself is done by the server function "team-email" (Brevo). The website never talks to the mail service.
create table if not exists public.admin_email_templates (
  key text primary key, name text not null, about text not null default '', subject text not null, body text not null,
  button_label text, button_url text, sort int not null default 100, active boolean not null default true, updated_at timestamptz not null default now());
create table if not exists public.admin_emails (
  id uuid primary key default gen_random_uuid(), at timestamptz not null default now(), sent_by uuid, to_user uuid, enquiry uuid, to_email text not null,
  template text, subject text not null, body text not null, status text not null check (status in ('sent', 'failed', 'test')), error text);
create index if not exists admin_emails_to_user on public.admin_emails (to_user, at desc);
create index if not exists admin_emails_by on public.admin_emails (sent_by, at desc);
alter table public.admin_email_templates enable row level security; alter table public.admin_emails enable row level security;
revoke all on public.admin_email_templates, public.admin_emails from anon, authenticated;
grant select on public.admin_email_templates, public.admin_emails to authenticated;
drop policy if exists "team reads email templates" on public.admin_email_templates;
create policy "team reads email templates" on public.admin_email_templates for select to authenticated using (public.team_in());
drop policy if exists "team reads sent emails" on public.admin_emails;
create policy "team reads sent emails" on public.admin_emails for select to authenticated using (public.has_perm('users.read') or public.has_perm('support.read'));

insert into public.app_config (key, value) values ('admin_emails_per_hour', '30') on conflict (key) do nothing;

-- {name} becomes the person's name. Words in [square brackets] must be replaced by the sender before the email can go.
insert into public.admin_email_templates (key, name, about, subject, body, button_label, button_url, sort) values
 ('reply', 'Answer a question', 'A reply to something the person asked us.', 'Your question to TalkAmigo',
  E'Thanks for getting in touch.\n\n[Write your answer here]\n\nIf anything is still unclear, just reply to this email and we\'ll help.', null, null, 10),
 ('finish_signup', 'Finish creating your account', 'For someone who started signing up and stopped.', 'Your TalkAmigo account is almost ready',
  E'You started creating your TalkAmigo account but didn\'t finish. It only takes a minute: open the app and log in with this email address to pick up where you left off.\n\nIf something went wrong during sign-up, reply to this email and tell us what happened.', 'Open TalkAmigo', 'talkamigo://', 20),
 ('warning', 'Community guidelines warning', 'A first warning after a report. No suspension.', 'A reminder about the TalkAmigo community guidelines',
  E'We reviewed a report about your account and found that [say what happened, for example: a message you sent in a talk room] goes against our community guidelines.\n\nThis is a warning: nothing changes on your account today. If it happens again, your account may be suspended.\n\nIf you think we got this wrong, reply to this email and a different member of the team will look at it again.', null, null, 30),
 ('suspended', 'Account suspended', 'Explains a suspension and how to appeal.', 'Your TalkAmigo account has been suspended',
  E'After reviewing your account, we have suspended it [for 7 days / until further notice].\n\nReason: [say which rule was broken and what happened].\n\nYou can appeal this decision by replying to this email within 7 days. A different member of the team will review it.', null, null, 40),
 ('unsuspended', 'Suspension lifted', 'Tells the person they can use the app again.', 'Your TalkAmigo account is active again',
  E'Good news: the suspension on your account has been lifted and you can use TalkAmigo again.\n\nThanks for your patience. Please keep our community guidelines in mind so everyone can enjoy practising together.', 'Open TalkAmigo', 'talkamigo://', 50),
 ('report_update', 'Update on a report they made', 'Tells someone what happened with their report.', 'An update on your report',
  E'Thank you for your report. We looked into it and [took action on the account / found that it does not break our guidelines].\n\nReports like yours help keep TalkAmigo safe and friendly. If you see anything else that worries you, press and hold the message or use the ••• menu to report it.', null, null, 60),
 ('cashout', 'About a cash-out', 'A question or update about a Diamond cash-out.', 'About your TalkAmigo cash-out',
  E'We\'re writing about the cash-out you asked for on [date].\n\n[Say what is happening: for example, we need you to finish setting up your payout details, or the payment has been sent and should arrive within a few working days.]\n\nIf you have a question, reply to this email.', 'Open TalkAmigo', 'talkamigo://', 70),
 ('teacher_more', 'Teacher application: we need something', 'Asks a teacher applicant to fix or resend something.', 'Your TalkAmigo teacher application: one more step',
  E'Thanks for applying to teach on TalkAmigo. Before we can approve your application, we need [a clearer photo of your ID / your payout details to be completed].\n\nOpen the app and go to Me to finish this step. It only takes a couple of minutes.', 'Open TalkAmigo', 'talkamigo://', 80),
 ('teacher_ok', 'Teacher application approved', 'Welcomes a new teacher.', 'You''re a TalkAmigo teacher',
  E'Congratulations: your teacher application is approved.\n\nYou can now plan paid lessons and open teacher rooms from the Me page. Your teacher badge is already on your profile.\n\nWelcome to the team of TalkAmigo teachers.', 'Plan my first lesson', 'talkamigo://', 90),
 ('blank', 'Write my own', 'Starts empty.', '', '', null, null, 999)
on conflict (key) do nothing;

-- May this team member send an email now? Returns the address and name to write to. Server function only.
create or replace function public.admin_email_start(p_actor uuid, p_user uuid, p_enquiry uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare lim int := coalesce((select (value #>> '{}')::int from app_config where key = 'admin_emails_per_hour'), 30); r jsonb;
begin
  if not (uid_has_perm(p_actor, 'support.act') or uid_has_perm(p_actor, 'users.write') or uid_has_perm(p_actor, 'moderation.act')) then raise exception 'not_allowed'; end if;
  if (select count(*) from admin_emails where sent_by = p_actor and at > now() - interval '1 hour') >= lim then raise exception 'too_many_emails'; end if;
  if (p_user is null) = (p_enquiry is null) then raise exception 'bad_target'; end if;
  if p_user is not null then
    select jsonb_build_object('email', u.email, 'name', p.display_name) into r from auth.users u left join profiles p on p.id = u.id where u.id = p_user;
  else
    select jsonb_build_object('email', e.email, 'name', e.name) into r from site_enquiries e where e.id = p_enquiry;
  end if;
  if r is null then raise exception 'not_found'; end if;
  if coalesce(r ->> 'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'no_email'; end if;
  return r;
end $$;

-- Record what was sent (or that it failed). A sent reply to a website enquiry marks it answered. Server function only.
create or replace function public.admin_email_done(p_actor uuid, p_user uuid, p_enquiry uuid, p_email text, p_template text, p_subject text, p_body text, p_status text, p_error text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  insert into admin_emails (sent_by, to_user, enquiry, to_email, template, subject, body, status, error)
    values (p_actor, p_user, p_enquiry, p_email, p_template, p_subject, p_body, p_status, p_error) returning id into i;
  insert into admin_audit_log (actor, actor_kind, action, target, before, after)
    values (p_actor, 'team', 'email.' || p_status, coalesce(p_user::text, p_email), null, jsonb_build_object('subject', p_subject, 'about', p_template, 'email_id', i));
  if p_enquiry is not null and p_status = 'sent' then
    update site_enquiries set status = 'answered', handled_by = p_actor, handled_at = now() where id = p_enquiry and status = 'new';
  end if;
  return i;
end $$;
revoke all on function public.admin_email_start(uuid, uuid, uuid), public.admin_email_done(uuid, uuid, uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_email_start(uuid, uuid, uuid), public.admin_email_done(uuid, uuid, uuid, text, text, text, text, text, text) to service_role;

-- Tidy-up found by the security test: the two sign-in audit triggers (added on main) could be "called" by visitors.
-- They do nothing when called directly, but nobody needs the right. Triggers keep working without it.
revoke all on function public.audit_auth_session(), public.audit_auth_factor() from public, anon, authenticated;
