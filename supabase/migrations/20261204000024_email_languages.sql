-- Emails in English, French and Spanish (founder, 4 Dec 2026).
-- Each ready-written and automatic email keeps its English text in subject/body (as before) and gains optional French and
-- Spanish versions in "texts": {"fr": {"subject","body"}, "es": {…}}. A missing version falls back to English.
-- The email follows the member's app language (saved at sign-up in their account details); the team can pick another one.

alter table public.admin_email_templates add column if not exists texts jsonb not null default '{}'::jsonb;
alter table public.admin_emails add column if not exists lang text not null default 'en' check (lang in ('en','fr','es'));

update public.admin_email_templates set texts = $t${"fr": {"subject": "Ton compte TalkAmigo a été suspendu", "body": "Après examen de ton compte, nous l’avons suspendu {length}.\n\nMotif : {reason}\n\nPendant la suspension, tu ne peux pas te connecter. Tes pièces et tes Diamants sont conservés.\n\nTu peux contester cette décision en répondant à cet e-mail dans les 7 jours. Une autre personne de l’équipe l’examinera."}, "es": {"subject": "Tu cuenta de TalkAmigo ha sido suspendida", "body": "Tras revisar tu cuenta, la hemos suspendido {length}.\n\nMotivo: {reason}\n\nMientras esté suspendida no puedes iniciar sesión. Tus monedas y Diamantes se conservan.\n\nPuedes apelar esta decisión respondiendo a este correo en un plazo de 7 días. Otra persona del equipo la revisará."}}$t$::jsonb where key = 'auto_suspended' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ton compte TalkAmigo est de nouveau actif", "body": "Bonne nouvelle : la suspension de ton compte a été levée et tu peux de nouveau utiliser TalkAmigo.\n\nMerci de garder en tête les règles de la communauté, pour que tout le monde prenne plaisir à pratiquer ensemble."}, "es": {"subject": "Tu cuenta de TalkAmigo vuelve a estar activa", "body": "Buenas noticias: hemos levantado la suspensión de tu cuenta y ya puedes volver a usar TalkAmigo.\n\nTen presentes las normas de la comunidad para que todo el mundo disfrute practicando."}}$t$::jsonb where key = 'auto_unsuspended' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ta formule TalkAmigo a changé", "body": "Notre équipe a modifié la formule de ton compte TalkAmigo. Ta formule est maintenant : {plan}.\n\nTu n’as rien à faire. Si tu as une question sur ce changement, réponds simplement à cet e-mail."}, "es": {"subject": "Tu plan de TalkAmigo ha cambiado", "body": "Nuestro equipo ha cambiado el plan de tu cuenta de TalkAmigo. Tu plan ahora es: {plan}.\n\nNo tienes que hacer nada. Si tienes alguna pregunta sobre este cambio, responde a este correo."}}$t$::jsonb where key = 'auto_plan' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Tu es prof sur TalkAmigo", "body": "Félicitations : tu es maintenant prof sur TalkAmigo.\n\nTon badge de prof est sur ton profil, et tu peux prévoir des cours payants et ouvrir des salons de prof depuis la page Moi.\n\nBienvenue dans l’équipe des profs TalkAmigo."}, "es": {"subject": "Ya eres profe en TalkAmigo", "body": "Enhorabuena: ya eres profe en TalkAmigo.\n\nTu insignia de profe está en tu perfil, y puedes planificar clases de pago y abrir salas de profe desde la página Yo.\n\nTe damos la bienvenida al equipo de profes de TalkAmigo."}}$t$::jsonb where key = 'auto_teacher_on' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Un changement concernant ton statut de prof TalkAmigo", "body": "Ton statut de prof sur TalkAmigo a été retiré. Tu peux continuer à utiliser TalkAmigo comme avant, mais tu ne peux plus donner de cours payants. L’argent que tu as déjà gagné te reste dû.\n\nSi tu penses qu’il s’agit d’une erreur, réponds à cet e-mail et nous réexaminerons la situation."}, "es": {"subject": "Un cambio en tu estado de profe en TalkAmigo", "body": "Hemos retirado tu estado de profe en TalkAmigo. Puedes seguir usando TalkAmigo como antes, pero ya no puedes dar clases de pago. El dinero que ya has ganado se te sigue debiendo.\n\nSi crees que es un error, responde a este correo y lo volveremos a revisar."}}$t$::jsonb where key = 'auto_teacher_off' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ta question à TalkAmigo", "body": "Merci de nous avoir écrit.\n\n[Écris ta réponse ici]\n\nSi quelque chose n’est pas clair, réponds simplement à cet e-mail et nous t’aiderons."}, "es": {"subject": "Tu pregunta a TalkAmigo", "body": "Gracias por escribirnos.\n\n[Escribe aquí tu respuesta]\n\nSi algo no queda claro, responde a este correo y te ayudaremos."}}$t$::jsonb where key = 'reply' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ton compte TalkAmigo est presque prêt", "body": "Tu as commencé à créer ton compte TalkAmigo sans aller jusqu’au bout. Ça ne prend qu’une minute : ouvre l’application et connecte-toi avec cette adresse e-mail pour reprendre là où tu t’es arrêté.\n\nSi quelque chose s’est mal passé pendant l’inscription, réponds à cet e-mail et raconte-nous ce qui s’est passé."}, "es": {"subject": "Tu cuenta de TalkAmigo está casi lista", "body": "Empezaste a crear tu cuenta de TalkAmigo pero no terminaste. Solo lleva un minuto: abre la app e inicia sesión con esta dirección de correo para continuar donde lo dejaste.\n\nSi algo salió mal durante el registro, responde a este correo y cuéntanos qué pasó."}}$t$::jsonb where key = 'finish_signup' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Un rappel des règles de la communauté TalkAmigo", "body": "Nous avons examiné un signalement concernant ton compte et constaté que [dis ce qui s’est passé, par exemple : un message que tu as envoyé dans un salon de parole] ne respecte pas les règles de la communauté.\n\nCeci est un avertissement : rien ne change sur ton compte aujourd’hui. Si cela se reproduit, ton compte pourra être suspendu.\n\nSi tu penses que nous nous sommes trompés, réponds à cet e-mail et une autre personne de l’équipe réexaminera la situation."}, "es": {"subject": "Un recordatorio sobre las normas de la comunidad de TalkAmigo", "body": "Hemos revisado una denuncia sobre tu cuenta y hemos visto que [di qué pasó, por ejemplo: un mensaje que enviaste en una sala de charla] incumple las normas de la comunidad.\n\nEsto es un aviso: hoy no cambia nada en tu cuenta. Si vuelve a ocurrir, tu cuenta podrá ser suspendida.\n\nSi crees que nos hemos equivocado, responde a este correo y otra persona del equipo lo volverá a revisar."}}$t$::jsonb where key = 'warning' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ton compte TalkAmigo a été suspendu", "body": "Après examen de ton compte, nous l’avons suspendu [pour 7 jours / jusqu’à nouvel ordre].\n\nMotif : [dis quelle règle n’a pas été respectée et ce qui s’est passé].\n\nTu peux contester cette décision en répondant à cet e-mail dans les 7 jours. Une autre personne de l’équipe l’examinera."}, "es": {"subject": "Tu cuenta de TalkAmigo ha sido suspendida", "body": "Tras revisar tu cuenta, la hemos suspendido [durante 7 días / hasta nuevo aviso].\n\nMotivo: [di qué norma se incumplió y qué pasó].\n\nPuedes apelar esta decisión respondiendo a este correo en un plazo de 7 días. Otra persona del equipo la revisará."}}$t$::jsonb where key = 'suspended' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ton compte TalkAmigo est de nouveau actif", "body": "Bonne nouvelle : la suspension de ton compte a été levée et tu peux de nouveau utiliser TalkAmigo.\n\nMerci de ta patience. Garde en tête les règles de la communauté, pour que tout le monde prenne plaisir à pratiquer ensemble."}, "es": {"subject": "Tu cuenta de TalkAmigo vuelve a estar activa", "body": "Buenas noticias: hemos levantado la suspensión de tu cuenta y ya puedes volver a usar TalkAmigo.\n\nGracias por tu paciencia. Ten presentes las normas de la comunidad para que todo el mundo disfrute practicando."}}$t$::jsonb where key = 'unsuspended' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Des nouvelles de ton signalement", "body": "Merci pour ton signalement. Nous l’avons examiné et [nous avons pris des mesures concernant ce compte / nous avons constaté qu’il ne va pas à l’encontre de nos règles].\n\nDes signalements comme le tien aident à garder TalkAmigo sûr et bienveillant. Si autre chose t’inquiète, appuie longuement sur le message ou utilise le menu ••• pour le signaler."}, "es": {"subject": "Novedades sobre tu denuncia", "body": "Gracias por tu denuncia. La hemos revisado y [hemos tomado medidas sobre la cuenta / hemos visto que no incumple nuestras normas].\n\nDenuncias como la tuya ayudan a que TalkAmigo siga siendo un lugar seguro y amable. Si ves algo más que te preocupe, mantén pulsado el mensaje o usa el menú ••• para denunciarlo."}}$t$::jsonb where key = 'report_update' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "À propos de ton retrait TalkAmigo", "body": "Nous t’écrivons au sujet du retrait que tu as demandé le [date].\n\n[Dis ce qui se passe : par exemple, il te reste à terminer la configuration de tes informations de paiement, ou le paiement a été envoyé et devrait arriver d’ici quelques jours ouvrés.]\n\nSi tu as une question, réponds à cet e-mail."}, "es": {"subject": "Sobre tu retirada de TalkAmigo", "body": "Te escribimos por la retirada que solicitaste el [fecha].\n\n[Di qué ocurre: por ejemplo, necesitamos que termines de configurar tus datos de cobro, o el pago se ha enviado y debería llegar en unos días laborables.]\n\nSi tienes alguna pregunta, responde a este correo."}}$t$::jsonb where key = 'cashout' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Ta candidature de prof TalkAmigo : encore une étape", "body": "Merci d’avoir postulé pour enseigner sur TalkAmigo. Avant de pouvoir valider ta candidature, il nous faut [une photo plus nette de ta pièce d’identité / tes informations de paiement complètes].\n\nOuvre l’application et va dans Moi pour terminer cette étape. Ça ne prend que quelques minutes."}, "es": {"subject": "Tu solicitud de profe en TalkAmigo: un paso más", "body": "Gracias por solicitar enseñar en TalkAmigo. Antes de poder aprobar tu solicitud, necesitamos [una foto más nítida de tu documento de identidad / que completes tus datos de cobro].\n\nAbre la app y ve a Yo para terminar este paso. Solo lleva un par de minutos."}}$t$::jsonb where key = 'teacher_more' and texts = '{}'::jsonb;
update public.admin_email_templates set texts = $t${"fr": {"subject": "Tu es prof sur TalkAmigo", "body": "Félicitations : ta candidature de prof est acceptée.\n\nTu peux maintenant prévoir des cours payants et ouvrir des salons de prof depuis la page Moi. Ton badge de prof est déjà sur ton profil.\n\nBienvenue dans l’équipe des profs TalkAmigo."}, "es": {"subject": "Ya eres profe en TalkAmigo", "body": "Enhorabuena: tu solicitud de profe está aprobada.\n\nYa puedes planificar clases de pago y abrir salas de profe desde la página Yo. Tu insignia de profe ya está en tu perfil.\n\nTe damos la bienvenida al equipo de profes de TalkAmigo."}}$t$::jsonb where key = 'teacher_ok' and texts = '{}'::jsonb;

-- who the email is for: now also says which language their app is in
create or replace function public.admin_email_start(p_actor uuid, p_user uuid, p_enquiry uuid)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare lim int := coalesce((select (value #>> '{}')::int from app_config where key = 'admin_emails_per_hour'), 30); r jsonb;
begin
  if not (uid_has_perm(p_actor, 'support.act') or uid_has_perm(p_actor, 'users.write') or uid_has_perm(p_actor, 'moderation.act')) then raise exception 'not_allowed'; end if;
  if (select count(*) from admin_emails where sent_by = p_actor and at > now() - interval '1 hour') >= lim then raise exception 'too_many_emails'; end if;
  if (p_user is null) = (p_enquiry is null) then raise exception 'bad_target'; end if;
  if p_user is not null then
    select jsonb_build_object('email', u.email, 'name', p.display_name, 'lang', u.raw_user_meta_data ->> 'lang') into r from auth.users u left join profiles p on p.id = u.id where u.id = p_user;
  else
    select jsonb_build_object('email', e.email, 'name', e.name, 'lang', left(e.locale, 2)) into r from site_enquiries e where e.id = p_enquiry;
  end if;
  if r is null then raise exception 'not_found'; end if;
  if coalesce(r ->> 'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'no_email'; end if;
  return r || jsonb_build_object('lang', case when r ->> 'lang' in ('fr','es') then r ->> 'lang' else 'en' end);
end $function$;

-- the record of a sent email remembers its language
create or replace function public.admin_email_lang(p_id uuid, p_lang text) returns void language sql security definer set search_path to 'public' as
$$ update admin_emails set lang = case when p_lang in ('fr','es') then p_lang else 'en' end where id = p_id $$;
revoke all on function public.admin_email_lang(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_email_lang(uuid, text) to service_role;   -- only the email sender (server) may call it

-- saving a text: p_lang 'en' works as before; 'fr' / 'es' save that language's subject and message only
-- (name, hint, button and on/off belong to the message, not to a language). Empty subject and message = remove that version.
drop function if exists public.admin_email_template_save(text, text, text, text, text, boolean, boolean);
create function public.admin_email_template_save(p_key text, p_name text, p_about text, p_subject text, p_body text, p_button boolean, p_active boolean, p_lang text default 'en')
 returns text language plpgsql security definer set search_path to 'public' as $function$
declare k text := nullif(btrim(coalesce(p_key, '')), ''); old admin_email_templates; is_auto boolean;
begin
  perform need_perm('config.write'); perform need_recent_code();
  if p_lang not in ('en','fr','es') then raise exception 'bad_value'; end if;
  p_name := btrim(coalesce(p_name, '')); p_subject := btrim(coalesce(p_subject, '')); p_body := btrim(replace(coalesce(p_body, ''), E'\r', ''));
  if p_lang <> 'en' then
    select * into old from admin_email_templates where key = k for update;
    if not found or k = 'blank' then raise exception 'not_found'; end if;
    if p_subject = '' and p_body = '' then
      update admin_email_templates set texts = texts - p_lang, updated_at = now() where key = k;
    else
      if length(p_subject) < 3 or length(p_subject) > 150 or length(p_body) < 10 or length(p_body) > 4000 then raise exception 'email_text_check'; end if;
      if old.auto and p_subject || p_body ~ '\[[^\]]*\]' then raise exception 'email_auto_blank'; end if;
      update admin_email_templates set texts = texts || jsonb_build_object(p_lang, jsonb_build_object('subject', p_subject, 'body', p_body)), updated_at = now() where key = k;
    end if;
    perform audit_write('email_text.saved', old.name, jsonb_build_object('language', p_lang, 'subject', old.texts -> p_lang ->> 'subject'), jsonb_build_object('language', p_lang, 'subject', nullif(p_subject, '')));
    return k;
  end if;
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
end $function$;
revoke all on function public.admin_email_template_save(text, text, text, text, text, boolean, boolean, text) from public, anon;
grant execute on function public.admin_email_template_save(text, text, text, text, text, boolean, boolean, text) to authenticated;

-- a member's page: which language their app is in (so the team writes to them in it)
CREATE OR REPLACE FUNCTION public.admin_user(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare res jsonb; money boolean := has_perm('money.read');
begin
  perform need_perm('users.read');
  select jsonb_build_object(
    'id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at, 'email_confirmed', u.email_confirmed_at is not null,
    'sign_in_with', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb), 'banned_until', u.banned_until,
    'is_staff', is_team(u.id),
    'app_lang', case when u.raw_user_meta_data ->> 'lang' in ('fr','es') then u.raw_user_meta_data ->> 'lang' else 'en' end,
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
end $function$
;

-- the Sent list shows each email in the language it was written in
CREATE OR REPLACE FUNCTION public.admin_emails_list(p_limit integer DEFAULT 50, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_search text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not (has_perm('users.read') or has_perm('support.read')) then raise exception 'not_allowed'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb) from (
    select e.id, e.at, e.to_email, e.to_user, e.subject, e.body, e.status, e.error, e.lang, (e.enquiry is not null) as website_reply,
           coalesce(t.name, 'Write my own') as about, coalesce(t.auto, false) as auto, p.display_name as to_name, coalesce(sp.display_name, st.email) as by_name
    from admin_emails e left join admin_email_templates t on t.key = e.template left join profiles p on p.id = e.to_user
      left join profiles sp on sp.id = e.sent_by left join staff st on st.user_id = e.sent_by
    where (p_before is null or e.at < p_before)
      and (s is null or e.to_email ilike '%' || s || '%' or e.subject ilike '%' || s || '%' or p.display_name ilike '%' || s || '%')
    order by e.at desc limit least(greatest(coalesce(p_limit, 50), 1), 100)) x);
end $function$
;
