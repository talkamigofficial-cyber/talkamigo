"""Emails in English, French and Spanish (dev database): who may save a language version, what is refused,
falling back to English, and the member's language reaching the sender. Run: python3 supabase/tests/email_languages_test.py"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__)); import sbq
q, as_user = sbq.q, sbq.as_user
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print('FAIL', name, '->', str(extra)[:300])
O, S, M = 'aaaaaaa8-0000-4000-8000-000000000001', 'aaaaaaa8-0000-4000-8000-000000000002', 'aaaaaaa8-0000-4000-8000-000000000003'
ids = f"'{O}','{S}','{M}'"
def clean():
    q(f"delete from admin_email_templates where name = 'Lang test message'; delete from staff where email like 'lang-%@admintest.invalid'; delete from profiles where id in ({ids}); delete from auth.users where id in ({ids}); delete from admin_audit_log where actor in ({ids});")
clean()
for i, m, role, meta in [(O, 'lang-owner', 'owner', '{}'), (S, 'lang-support', 'support', '{}'), (M, 'lang-member', None, '{"lang":"es"}')]:
    q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, raw_user_meta_data) values ('{i}','authenticated','authenticated','{m}@admintest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000','{meta}')")
    if role: q(f"insert into staff (email, role_key, user_id) values ('{m}@admintest.invalid','{role}','{i}')")
refused = lambda r, word='': isinstance(r, dict) and word in r.get('message', '')
save = lambda uid, key, sub, body, lang, **kw: as_user(uid, f"select admin_email_template_save({key}, 'Lang test message', '', $s${sub}$s$, $b${body}$b$, false, true, '{lang}') as k", **kw)
try:
    r = save(O, 'null', 'English subject', 'English words for the test message.', 'en'); key = r[0]['k'] if isinstance(r, list) else None
    t('owner creates a message (English)', bool(key), r)
    t('French version saved', isinstance(save(O, f"'{key}'", 'Sujet français', 'Les mots français du message de test.', 'fr'), list))
    row = q(f"select subject, texts from admin_email_templates where key = '{key}'")[0]
    t('English untouched, French stored, no Spanish yet', row['subject'] == 'English subject' and row['texts']['fr']['subject'] == 'Sujet français' and 'es' not in row['texts'], row)
    t('support role cannot save a language', refused(save(S, f"'{key}'", 'Asunto', 'Las palabras en español del mensaje.', 'es'), 'not_allowed'))
    t('old authenticator code refused', refused(save(O, f"'{key}'", 'Asunto', 'Las palabras en español del mensaje.', 'es', code_age=3600), 'fresh_code_needed'))
    t('email-code-only session refused', refused(save(O, f"'{key}'", 'Asunto', 'Las palabras en español del mensaje.', 'es', aal='aal1')))
    t('unknown language refused', refused(save(O, f"'{key}'", 'Betreff', 'Die deutschen Worte der Nachricht.', 'de'), 'bad_value'))
    t('too-short text refused', refused(save(O, f"'{key}'", 'A', 'short', 'es'), 'email_text_check'))
    t('a language cannot be saved on a message that does not exist', refused(save(O, "'custom_nope'", 'Asunto', 'Las palabras en español del mensaje.', 'es'), 'not_found'))
    t('automatic email: [brackets] refused in French too', refused(as_user(O, "select admin_email_template_save('auto_plan', 'x', '', 'Ta formule a changé', 'Ta formule est maintenant [formule].', true, true, 'fr')"), 'email_auto_blank'))
    t('…and the real French text is unchanged', q("select texts->'fr'->>'subject' s from admin_email_templates where key='auto_plan'")[0]['s'] == 'Ta formule TalkAmigo a changé')
    t('emptying a version removes it (back to English)', isinstance(save(O, f"'{key}'", '', '', 'fr'), list) and q(f"select texts from admin_email_templates where key = '{key}'")[0]['texts'] == {})
    t('language saves are in the audit log', q(f"select count(*) n from admin_audit_log where actor = '{O}' and action = 'email_text.saved' and after->>'language' = 'fr'")[0]['n'] == 2)
    t('every built-in email has French and Spanish', q("select count(*) n from admin_email_templates where key <> 'blank' and key not like 'custom_%' and not (texts ? 'fr' and texts ? 'es')")[0]['n'] == 0)
    t('automatic emails keep their fill-ins in every language', q("""select count(*) n from admin_email_templates t, lateral (select m[1] f from regexp_matches(t.subject || t.body, '\\{(\\w+)\\}', 'g') m) x, jsonb_each(t.texts) l
        where t.auto and position('{' || x.f || '}' in (l.value->>'subject') || (l.value->>'body')) = 0""")[0]['n'] == 0)
    t('no "vous" in the French texts', q("select count(*) n from admin_email_templates where texts->'fr'->>'body' ~* '\\m(vous|votre|vos)\\M' or texts->'fr'->>'subject' ~* '\\m(vous|votre|vos)\\M'")[0]['n'] == 0)
    who = q(f"select admin_email_start('{O}', '{M}', null) r")
    t("the sender is told the member's language", isinstance(who, list) and who[0]['r']['lang'] == 'es', who)
    t('unknown or missing language means English', q(f"select admin_email_start('{O}', '{S}', null) r")[0]['r']['lang'] == 'en')
    t('member page shows the app language', as_user(O, f"select admin_user('{M}') r")[0]['r']['app_lang'] == 'es')
    t('members cannot touch the language record', refused(as_user(M, "select admin_email_lang(gen_random_uuid(), 'fr')"), 'permission denied') and refused(as_user(None, "select admin_email_lang(gen_random_uuid(), 'fr')"), 'permission denied'))
    t('only the server may write the language record', q("select has_function_privilege('service_role','public.admin_email_lang(uuid,text)','execute') a, has_function_privilege('authenticated','public.admin_email_lang(uuid,text)','execute') b, has_function_privilege('anon','public.admin_email_lang(uuid,text)','execute') c")[0] == {'a': True, 'b': False, 'c': False})
    t('members cannot read the email texts', as_user(M, 'select count(*) n from admin_email_templates')[0]['n'] == 0)
finally:
    clean()
print(f'{ok} / {ok + bad} passed'); sys.exit(1 if bad else 0)
