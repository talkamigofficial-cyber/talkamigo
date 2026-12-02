# Admin website foundation (2 Dec 2026): staff, roles, permissions, audit. Acts as different test people, then cleans up.
# Run: python3 supabase/tests/admin_test.py
from sbq import q, as_user
O='aaaaaaa1-0000-4000-8000-000000000001'; F='aaaaaaa1-0000-4000-8000-000000000002'; X='aaaaaaa1-0000-4000-8000-000000000003'; N='aaaaaaa1-0000-4000-8000-000000000004'
IDS=f"('{O}','{F}','{X}','{N}')"
R=[]
def t(name, got, want, absent=False):
  ok = (want not in str(got)) if absent else (want in str(got)); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"""delete from staff where email like '%@admintest.invalid'; delete from profiles where id in {IDS}; delete from auth.users where id in {IDS};
        delete from admin_audit_log where actor in {IDS} or target like '%@admintest.invalid' or target in ('{O}','{F}','{X}','{N}');""")
clean()
rows=",".join(f"('{i}','authenticated','authenticated','{e}@admintest.invalid',{c},now(),now(),'00000000-0000-0000-0000-000000000000')"
  for i,e,c in [(O,'owner','now()'),(F,'finance','now()'),(X,'outsider','now()'),(N,'unconfirmed','null')])
q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values {rows};")
as_user(F,"select complete_signup('admintest_f','Fin','1990-01-01','FR',null,true,'woman');")
old=q("select value from app_config where key='cashouts_per_month'")[0]['value']
q("insert into staff (email, role_key) values ('owner@admintest.invalid','owner');")

# who gets in
t('not signed in: no access', as_user(None,"select admin_me() as m;"), 'permission denied')
t('outsider: admin_me is empty', as_user(X,"select admin_me() as m;"), "'m': None")
t('owner links at first sign-in', as_user(O,"select admin_me() as m;"), "'role': 'owner'")
t('owner link is audited', q("select count(*) as n from admin_audit_log where action='staff.linked' and target='owner@admintest.invalid';"), "'n': 1")
t('outsider cannot list staff', as_user(X,"select admin_staff_list();"), 'not_allowed')
t('outsider cannot read audit', as_user(X,"select admin_audit();"), 'not_allowed')
t('outsider cannot list users', as_user(X,"select admin_users();"), 'not_allowed')
t('outsider cannot see overview', as_user(X,"select admin_overview();"), 'not_allowed')
t('outsider cannot change settings', as_user(X,"select admin_config_set('cashouts_per_month','99'::jsonb);"), 'not_allowed')
t('outsider cannot read staff table', as_user(X,"select count(*) from staff;"), 'permission denied')
t('outsider cannot write staff table', as_user(X,"insert into staff (email, role_key) values ('outsider@admintest.invalid','owner');"), 'permission denied')
t('outsider cannot read roles table', as_user(X,"select count(*) from admin_roles;"), 'permission denied')
t('outsider cannot call need_perm/sync helpers', as_user(X,f"select staff_sync_profile('{X}');"), 'permission denied')
t('outsider cannot write audit log', as_user(X,"insert into admin_audit_log (actor_kind, action) values ('team','fake');"), 'permission denied')

# owner manages the team
t('owner adds finance', as_user(O,"select admin_staff_save('Finance@AdminTest.invalid ','finance');"), "'role': 'finance'")
t('owner adds unconfirmed email', as_user(O,"select admin_staff_save('unconfirmed@admintest.invalid','admin');"), 'unconfirmed@')
t('unknown role refused', as_user(O,"select admin_staff_save('x@admintest.invalid','boss');"), 'unknown_role')
t('bad email refused', as_user(O,"select admin_staff_save('not-an-email','support');"), 'violates check')
t('owner cannot change own access', as_user(O,"select admin_staff_save('owner@admintest.invalid','support',false);"), 'not_yourself')
t('unconfirmed email does NOT get in', as_user(N,"select admin_me() as m;"), "'m': None")
t('finance links, profile becomes team', as_user(F,"select admin_me() as m;"), "'role': 'finance'")
t('profile role synced', q(f"select role from profiles where id='{F}';"), "'role': 'team'")
t('is_team true for finance', as_user(F,"select is_team() as t;"), "'t': True")

# permissions by role
t('finance reads audit', as_user(F,"select jsonb_array_length(admin_audit(5)) as n;"), "'n': ")
t('finance lists users', as_user(F,"select (admin_users('admintest_f')->>'total') as n;"), "'n': '1'")
t('user search by email', as_user(F,"select (admin_users('OWNER@admintest')->>'total') as n;"), "'n': '1'")
t('finance cannot manage team', as_user(F,"select admin_staff_save('x@admintest.invalid','support');"), 'not_allowed')
t('finance cannot change settings', as_user(F,"select admin_config_set('cashouts_per_month','99'::jsonb);"), 'not_allowed')
t('finance still cannot touch own profile role', as_user(F,f"update profiles set role='admin' where id='{F}';"), 'not_allowed')
t('owner changes a setting', as_user(O,"select admin_config_set('cashouts_per_month','3'::jsonb);"), 'admin_config_set')
t('setting changed', q("select value from app_config where key='cashouts_per_month'"), "3")
t('setting change audited with who', q(f"select actor_kind, after from admin_audit_log where action='app_config.update' and actor='{O}' order by id desc limit 1;"), "'actor_kind': 'team'")
t('unknown setting refused', as_user(O,"select admin_config_set('made_up_key','1'::jsonb);"), 'unknown_key')
t('audit shows actor name', as_user(O,"select admin_audit(5, null, 'app_config') as a;"), 'owner@admintest.invalid')
t('sign-in is audited', as_user(F,"select admin_signed_in();") and q("select count(*) as n from admin_audit_log where action='admin.sign_in' and target='finance@admintest.invalid';"), "'n': 1")

# switching someone off
t('owner switches finance off', as_user(O,"select admin_staff_save('finance@admintest.invalid','finance',false);"), "'active': False")
t('finance is out at once', as_user(F,"select admin_me() as m;"), "'m': None")
t('finance has no permissions', as_user(F,"select admin_users();"), 'not_allowed')
t('profile role back to user', q(f"select role from profiles where id='{F}';"), "'role': 'user'")
t('staff changes audited', q("select count(*) as n from admin_audit_log where action in ('staff.added','staff.changed') and target='finance@admintest.invalid';"), "'n': 2")
t('reminders skip staff emails', q("select count(*) as n from unfinished_signups() where email like '%owner@admintest.invalid';"), "'n': 0")

q(f"update app_config set value='{old}'::jsonb where key='cashouts_per_month';"); q("delete from admin_audit_log where action='app_config.update' and target='cashouts_per_month' and actor is null and at > now() - interval '5 minutes';")
clean()
print(sum(R),'/',len(R),'passed')
