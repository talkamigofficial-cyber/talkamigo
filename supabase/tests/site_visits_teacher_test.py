# Website page-view counts and "I'd like to teach" notes (5 Dec 2026). Run: python3 supabase/tests/site_visits_teacher_test.py
from sbq import q, as_user
O='aaaaaaa8-0000-4000-8000-000000000001'; T='aaaaaaa8-0000-4000-8000-000000000003'; S='aaaaaaa8-0000-4000-8000-000000000004'; U='aaaaaaa8-0000-4000-8000-000000000005'
ALL=[O,T,S,U]; IDS="('"+"','".join(ALL)+"')"
R=[]
def t(name, got, want, absent=False):
  ok = (want not in str(got)) if absent else (want in str(got)); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"""delete from staff where email like '%@teachtest.invalid'; delete from site_teacher_interest where email like '%@teachtest.invalid';
        delete from site_visits where path like '/zz-test%'; delete from auth.users where id in {IDS}; delete from admin_audit_log where actor in {IDS};""")
clean()
rows=",".join(f"('{i}','authenticated','authenticated','{e}@teachtest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000')" for i,e in [(O,'owner'),(T,'translator'),(S,'support'),(U,'user')])
q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values {rows};")
q(f"insert into staff (email, role_key, user_id) values ('owner@teachtest.invalid','owner','{O}'),('translator@teachtest.invalid','translator','{T}'),('support@teachtest.invalid','support','{S}');")

# page views
v=lambda: q("select path, locale, ref, device, views, entries from site_visits where path like '/zz-test%' order by path, ref;")
as_user(None,"select site_visit('/zz-test/', 'fr', 'WWW.TikTok.com', 'phone', true);")
as_user(None,"select site_visit('/zz-test/', 'fr', 'tiktok.com', 'phone', false);")
t('two views of one page = one row, counted', v(), "'ref': 'tiktok.com', 'device': 'phone', 'views': 2, 'entries': 1")
as_user(None,"select site_visit('/zz-test/<script>', 'fr', '', 'phone', true);"); as_user(None,"select site_visit('/zz-test/?email=a@b.c', 'fr', '', 'phone', true);")
t('odd addresses are ignored (nothing typed by a visitor is stored)', len(v()), '1')
as_user(None,"select site_visit('/zz-test/b/', 'english', 'evil site/?q=1', 'fridge', false);")
t('odd values fall back to safe ones', v(), "'path': '/zz-test/b/', 'locale': 'en', 'ref': '', 'device': 'desktop', 'views': 1, 'entries': 0")
t('visitor cannot read the counts', as_user(None,"select count(*) from site_visits;"), 'permission denied')
t('visitor cannot call the team function', as_user(None,"select admin_site_visits();"), 'permission denied')
t('user cannot call the team function', as_user(U,"select admin_site_visits();"), 'not_allowed')
t('support role has no website section', as_user(S,"select admin_site_visits();"), 'not_allowed')
r=as_user(O,"select admin_site_visits(7) as r;")
t('owner sees totals', r, "'days': 7"); t('with pages', r, '/zz-test/'); t('and where visitors came from', r, 'tiktok.com')
t('one line per day, even empty days', len(r[0]['r']['by_day']), '7')
t('translator sees the counts too', as_user(T,"select admin_site_visits(7) as r;"), '/zz-test/')

# I'd like to teach
n=lambda: q("select count(*) as n from site_teacher_interest where email like '%@teachtest.invalid';")
send=lambda a: as_user(None,f"select site_teacher_interest_send({a}) as r;")
t('visitor sends a note', send("' Ana Ruiz ', ' Ana@TeachTest.invalid ', 'Spanish, Catalan', true, '1to3', 'es', 'I teach adults.', 'es'"), "'ok': True")
t('saved tidy', q("select name, email, teaches, experience, country, note, locale, status from site_teacher_interest where email='ana@teachtest.invalid';"), "'name': 'Ana Ruiz', 'email': 'ana@teachtest.invalid', 'teaches': 'Spanish, Catalan', 'experience': '1to3', 'country': 'ES'")
t('same email twice = one entry, same answer', send("'Ana', 'ana@teachtest.invalid', 'Spanish', true") and n(), "'n': 1")
t('no consent, no entry', send("'B', 'b@teachtest.invalid', 'French', false"), 'consent_needed')
t('bad email refused', send("'B', 'nope', 'French', true"), 'bad_email')
t('name needed', send("'  ', 'b@teachtest.invalid', 'French', true"), 'bad_value')
t('language needed', send("'B', 'b@teachtest.invalid', '', true"), 'bad_value')
t('robot field filled: pretend ok, save nothing', send("'Bot', 'bot@teachtest.invalid', 'French', true, null, null, null, null, 'http://spam'") and n(), "'n': 1")
t('odd values are dropped, not errors', send("'C', 'c@teachtest.invalid', 'German', true, 'forever', 'Germany', null, 'deutsch'") and q("select experience, country, locale from site_teacher_interest where email='c@teachtest.invalid';"), "'experience': None, 'country': None, 'locale': None")
t('visitor cannot read the list', as_user(None,"select count(*) from site_teacher_interest;"), 'permission denied')
t('visitor cannot call the team function', as_user(None,"select admin_teacher_interest();"), 'permission denied')
t('user cannot call the team function', as_user(U,"select admin_teacher_interest();"), 'not_allowed')
t('owner sees details', as_user(O,"select admin_teacher_interest() as r;"), 'I teach adults.')
tr=as_user(T,"select admin_teacher_interest() as r;")
t('translator sees totals', tr, "'details_shown': False"); t('but no emails', tr, 'ana@teachtest.invalid', absent=True); t('and no notes', tr, 'I teach adults.', absent=True)
i=q("select id from site_teacher_interest where email='ana@teachtest.invalid';")[0]['id']
t('translator cannot change one', as_user(T,f"select admin_teacher_interest_set('{i}','contacted');"), 'not_allowed')
t('owner marks as contacted', as_user(O,f"select admin_teacher_interest_set('{i}','contacted');") and q(f"select status from site_teacher_interest where id='{i}';"), 'contacted')
t('made-up status refused', as_user(O,f"select admin_teacher_interest_set('{i}','hired');"), 'bad_value')
t('status change is in the audit log', q(f"select action from admin_audit_log where actor='{O}' and target='{i}';"), 'teacher_interest.status')
t('translator cannot remove one', as_user(T,f"select admin_teacher_interest_remove('{i}');"), 'not_allowed')
t('owner removes one', as_user(O,f"select admin_teacher_interest_remove('{i}');") and q(f"select count(*) as n from site_teacher_interest where id='{i}';"), "'n': 0")
t('removal is in the audit log', q(f"select action from admin_audit_log where actor='{O}' and action='teacher_interest.remove';"), 'teacher_interest.remove')
clean()
print(f"{sum(R)} / {len(R)} passed"); raise SystemExit(0 if all(R) else 1)
