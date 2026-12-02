# Public website waiting list (3 Dec 2026). Run: python3 supabase/tests/site_waitlist_test.py
from sbq import q, as_user
O='aaaaaaa7-0000-4000-8000-000000000001'; T='aaaaaaa7-0000-4000-8000-000000000003'; S='aaaaaaa7-0000-4000-8000-000000000004'; U='aaaaaaa7-0000-4000-8000-000000000005'
ALL=[O,T,S,U]; IDS="('"+"','".join(ALL)+"')"
R=[]
def t(name, got, want, absent=False):
  ok = (want not in str(got)) if absent else (want in str(got)); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"""delete from staff where email like '%@waittest.invalid'; delete from site_waitlist where email like '%@waittest.invalid';
        delete from auth.users where id in {IDS}; delete from admin_audit_log where actor in {IDS};""")
clean()
rows=",".join(f"('{i}','authenticated','authenticated','{e}@waittest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000')" for i,e in [(O,'owner'),(T,'translator'),(S,'support'),(U,'user')])
q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values {rows};")
q(f"insert into staff (email, role_key, user_id) values ('owner@waittest.invalid','owner','{O}'),('translator@waittest.invalid','translator','{T}'),('support@waittest.invalid','support','{S}');")
n=lambda: q("select count(*) as n from site_waitlist where email like '%@waittest.invalid';")

t('visitor joins', as_user(None,"select site_waitlist_join(' Ana@WaitTest.invalid ', true, 'ios', 'fr', 'es', 'es', 'utm:tiktok') as r;"), "'ok': True")
t('saved lower-case with details', q("select email, platform, learning, country, locale, source from site_waitlist where email='ana@waittest.invalid';"), "'country': 'ES'")
t('same email twice = one entry, same answer', as_user(None,"select site_waitlist_join('ana@waittest.invalid', true) as r;") and n(), "'n': 1")
t('no consent, no entry', as_user(None,"select site_waitlist_join('b@waittest.invalid', false);"), 'consent_needed')
t('bad email refused', as_user(None,"select site_waitlist_join('not-an-email', true);"), 'bad_email')
t('robot field filled: pretend ok, save nothing', as_user(None,"select site_waitlist_join('bot@waittest.invalid', true, null, null, null, null, null, 'http://spam') as r;") and n(), "'n': 1")
t('odd values are dropped, not errors', as_user(None,"select site_waitlist_join('c@waittest.invalid', true, 'windows', 'French!!', 'Spain', 'english') as r;") and q("select platform, learning, country, locale from site_waitlist where email='c@waittest.invalid';"), "'platform': None, 'learning': None, 'country': None, 'locale': None")
t('visitor cannot read the list', as_user(None,"select count(*) from site_waitlist;"), 'permission denied')
t('signed-in user cannot read the list', as_user(U,"select count(*) from site_waitlist;"), 'permission denied')
t('visitor cannot call the team function', as_user(None,"select admin_waitlist();"), 'permission denied')
t('user cannot call the team function', as_user(U,"select admin_waitlist();"), 'not_allowed')
t('support role has no website section', as_user(S,"select admin_waitlist();"), 'not_allowed')
t('owner sees emails', as_user(O,"select admin_waitlist() as r;"), 'ana@waittest.invalid')
t('translator sees totals but emails are hidden', as_user(T,"select admin_waitlist() as r;"), 'ana@waittest.invalid', absent=True)
t('translator gets a masked email', as_user(T,"select admin_waitlist() as r;"), 'a•••@waittest.invalid')
cid=q("select id from site_waitlist where email='c@waittest.invalid';")[0]['id']
t('translator cannot remove', as_user(T,f"select admin_waitlist_remove('{cid}');"), 'not_allowed')
t('owner removes one', as_user(O,f"select admin_waitlist_remove('{cid}');") and n(), "'n': 1")
t('removal is in the audit log', q(f"select count(*) as n from admin_audit_log where actor='{O}' and action='waitlist.remove';"), "'n': 1")
t('big export is in the audit log', as_user(O,"select admin_waitlist(5000) as r;") and q(f"select count(*) as n from admin_audit_log where actor='{O}' and action='waitlist.export';"), "'n': 1")
t('wrong token removes nothing', as_user(None,"select site_waitlist_leave(gen_random_uuid()) as r;") and n(), "'n': 1")
tok=q("select token from site_waitlist where email='ana@waittest.invalid';")[0]['token']
t('unsubscribe link deletes the entry', as_user(None,f"select site_waitlist_leave('{tok}') as r;") and n(), "'n': 0")
clean()
print(f"\n{sum(R)}/{len(R)} passed"); raise SystemExit(0 if all(R) else 1)
