-- Emails page in the admin website (founder, 4 Dec 2026: "we have to be able to control everything"):
-- the team edits the ready-written and automatic messages, switches each one on or off, and reads every email sent.
-- Changing a message needs the settings permission and a fresh authenticator code, and is written to the audit log.
create or replace function public.admin_email_template_save(p_key text, p_name text, p_about text, p_subject text, p_body text, p_button boolean, p_active boolean) returns text
language plpgsql security definer set search_path = public as $$
declare k text := nullif(btrim(coalesce(p_key, '')), ''); old admin_email_templates; is_auto boolean;
begin
  perform need_perm('config.write'); perform need_recent_code();
  p_name := btrim(coalesce(p_name, '')); p_subject := btrim(coalesce(p_subject, '')); p_body := btrim(replace(coalesce(p_body, ''), E'\r', ''));
  if length(p_name) < 3 or length(p_name) > 60 then raise exception 'email_name_check'; end if;
  if k is null then                                     -- a new ready-written message
    if (select count(*) from admin_email_templates) >= 60 then raise exception 'email_too_many_templates'; end if;
    k := 'custom_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    insert into admin_email_templates (key, name, about, subject, body, sort) values (k, p_name, '', '', '', 500);
  end if;
  select * into old from admin_email_templates where key = k for update;
  if not found then raise exception 'not_found'; end if;
  is_auto := old.auto;
  if k <> 'blank' and (length(p_subject) < 3 or length(p_subject) > 150 or length(p_body) < 10 or length(p_body) > 4000) then raise exception 'email_text_check'; end if;
  if is_auto and p_subject || p_body ~ '\[[^\]]*\]' then raise exception 'email_auto_blank'; end if;   -- nobody is there to fill a blank in
  update admin_email_templates set name = case when is_auto then name else p_name end, about = left(btrim(coalesce(p_about, '')), 160), subject = p_subject, body = p_body,
    button_label = case when p_button then 'Open TalkAmigo' end, button_url = case when p_button then 'talkamigo://' end,
    active = case when k = 'blank' then true else coalesce(p_active, true) end, updated_at = now() where key = k;
  perform audit_write('email_text.saved', old.name, jsonb_build_object('subject', old.subject, 'active', old.active), jsonb_build_object('subject', p_subject, 'active', coalesce(p_active, true)));
  return k;
end $$;

create or replace function public.admin_email_template_remove(p_key text) returns void
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  perform need_perm('config.write'); perform need_recent_code();
  delete from admin_email_templates where key = p_key and key like 'custom\_%' returning name into n;   -- only ones the team added; the built-in ones can be switched off
  if n is null then raise exception 'not_found'; end if;
  perform audit_write('email_text.removed', n, null, null);
end $$;

-- Every message, including switched-off ones (the writer and the automatic emails only read active ones).
create or replace function public.admin_email_templates_all() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not team_in() then raise exception 'not_allowed'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(t) order by t.auto, t.sort, t.name), '[]'::jsonb) from admin_email_templates t);
end $$;

-- Emails sent, newest first, with who sent them and to whom.
create or replace function public.admin_emails_list(p_limit int default 50, p_before timestamptz default null, p_search text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not (has_perm('users.read') or has_perm('support.read')) then raise exception 'not_allowed'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb) from (
    select e.id, e.at, e.to_email, e.to_user, e.subject, e.body, e.status, e.error, (e.enquiry is not null) as website_reply,
           coalesce(t.name, 'Write my own') as about, coalesce(t.auto, false) as auto, p.display_name as to_name, coalesce(sp.display_name, st.email) as by_name
    from admin_emails e left join admin_email_templates t on t.key = e.template left join profiles p on p.id = e.to_user
      left join profiles sp on sp.id = e.sent_by left join staff st on st.user_id = e.sent_by
    where (p_before is null or e.at < p_before)
      and (s is null or e.to_email ilike '%' || s || '%' or e.subject ilike '%' || s || '%' or p.display_name ilike '%' || s || '%')
    order by e.at desc limit least(greatest(coalesce(p_limit, 50), 1), 100)) x);
end $$;
revoke all on function public.admin_email_template_save(text, text, text, text, text, boolean, boolean), public.admin_email_template_remove(text), public.admin_email_templates_all(), public.admin_emails_list(int, timestamptz, text) from public, anon;
grant execute on function public.admin_email_template_save(text, text, text, text, text, boolean, boolean), public.admin_email_template_remove(text), public.admin_email_templates_all(), public.admin_emails_list(int, timestamptz, text) to authenticated;
