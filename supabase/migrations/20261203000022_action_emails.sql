-- Emails that go out by themselves when the team acts on an account (founder, 3 Dec 2026):
-- suspend, lift a suspension, change the plan, give or remove teacher status.
-- They are ready-written messages like the others, marked "auto" so they don't show in the "What is it about?" list.
-- {length}, {reason} and {plan} are filled in by the admin site from what the team member chose.
alter table public.admin_email_templates add column if not exists auto boolean not null default false;
insert into public.admin_email_templates (key, name, about, subject, body, button_label, button_url, sort, auto) values
 ('auto_suspended', 'Sent when an account is suspended', '', 'Your TalkAmigo account has been suspended',
  E'After reviewing your account, we have suspended it {length}.\n\nReason: {reason}\n\nWhile it is suspended you can''t sign in. Your Coins and Diamonds are kept.\n\nYou can appeal this decision by replying to this email within 7 days. A different member of the team will review it.', null, null, 1, true),
 ('auto_unsuspended', 'Sent when a suspension is lifted', '', 'Your TalkAmigo account is active again',
  E'Good news: the suspension on your account has been lifted and you can use TalkAmigo again.\n\nPlease keep our community guidelines in mind so everyone can enjoy practising together.', 'Open TalkAmigo', 'talkamigo://', 2, true),
 ('auto_plan', 'Sent when the team changes a plan', '', 'Your TalkAmigo plan has changed',
  E'Our team has changed the plan on your TalkAmigo account. Your plan is now: {plan}.\n\nYou don''t need to do anything. If you have a question about this change, just reply to this email.', 'Open TalkAmigo', 'talkamigo://', 3, true),
 ('auto_teacher_on', 'Sent when someone becomes a teacher', '', 'You''re a TalkAmigo teacher',
  E'Congratulations: you are now a TalkAmigo teacher.\n\nYour teacher badge is on your profile, and you can plan paid lessons and open teacher rooms from the Me page.\n\nWelcome to the team of TalkAmigo teachers.', 'Open TalkAmigo', 'talkamigo://', 4, true),
 ('auto_teacher_off', 'Sent when teacher status is removed', '', 'A change to your TalkAmigo teacher status',
  E'Your teacher status on TalkAmigo has been removed. You can keep using TalkAmigo as before, but you can no longer give paid lessons. Money you have already earned is still owed to you.\n\nIf you think this is a mistake, reply to this email and we''ll look at it again.', null, null, 5, true)
on conflict (key) do nothing;
