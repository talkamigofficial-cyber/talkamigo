"""Security review tests for the admin backend (dev database). Every admin function is called as: a visitor, a signed-in
app user who is not staff, staff who only typed the email code, staff with the wrong role, and staff whose authenticator
code is old. Nothing may get through. Run: python3 supabase/tests/admin_security_test.py"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__)); import sbq
q, as_user = sbq.q, sbq.as_user
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print('FAIL', name, '->', str(extra)[:300])
IDS = {r: f'aaaaaaa7-0000-4000-8000-00000000000{i}' for i, r in enumerate(['owner', 'admin', 'finance', 'moderator', 'support', 'editor', 'translator', 'analyst', 'outsider'], 1)}
mail = lambda r: f'sec-{r}@admintest.invalid'
ids = ','.join(f"'{v}'" for v in IDS.values())
def clean():
    q(f"delete from staff where email like 'sec-%@admintest.invalid'; delete from profiles where id in ({ids}); delete from auth.users where id in ({ids}); delete from admin_audit_log where actor in ({ids}) or target like 'sec-%@admintest.invalid';")
clean()
for r, i in IDS.items():
    q(f"""insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values ('{i}','authenticated','authenticated','{mail(r)}',now(),now(),now(),'00000000-0000-0000-0000-000000000000');""")
    if r != 'outsider': q(f"insert into staff (email, role_key, user_id) values ('{mail(r)}','{r}','{i}')")
refused = lambda res: isinstance(res, dict) and 'message' in res
def why(res): return res.get('message', '') if isinstance(res, dict) else ''

# every admin function, with harmless made-up arguments
DUMMY = {'uuid': "'00000000-0000-4000-8000-000000000000'::uuid", 'text': "'x'", 'jsonb': "'{}'::jsonb", 'boolean': 'false', 'integer': '1', 'bigint': '1', 'timestamp with time zone': 'null::timestamptz'}
fns = q("""select p.proname n, p.oid::regprocedure::text sig, pg_get_function_identity_arguments(p.oid) args, provolatile v,
                  array(select distinct m[1] from regexp_matches(prosrc, '(?:need|has)_perm\\(''([a-z.*]+)''\\)', 'g') m) perms, prosrc ~ 'need_recent_code' as fresh
           from pg_proc p where pronamespace='public'::regnamespace and proname like 'admin\\_%' order by 1""")
def call(f):
    args = [a.strip() for a in f['args'].split(',')] if f['args'] else []
    vals = []
    for a in args:
        typ = a.split(' ', 1)[1] if ' ' in a else a
        vals.append(DUMMY[typ])
    return f"select {f['n']}({', '.join(vals)}) as r;"
t('there are admin functions to test', len(fns) >= 30, len(fns))
SOFT = {'admin_me', 'admin_two_step', 'admin_signed_in', 'admin_roles_list'}   # answer "nothing" instead of an error for non-staff

# 1. visitors (not signed in)
for f in fns:
    res = as_user(None, call(f))
    t(f"visitor refused: {f['n']}", refused(res) and ('permission denied' in why(res)), res)
# 2. a signed-in app user who is not on the team (even with a second step)
for f in fns:
    res = as_user(IDS['outsider'], call(f))
    t(f"non-staff refused: {f['n']}", (refused(res) and ('not_allowed' in why(res) or 'permission denied for function' in why(res))) or (f['n'] in SOFT and not refused(res) and res[0]['r'] in (None, [], '')), res)
# 3. staff (owner!) who only typed the email code: nothing works until the second step
for f in fns:
    res = as_user(IDS['owner'], call(f), aal='aal1')
    t(f"owner before second step refused: {f['n']}", (refused(res) and ('not_allowed' in why(res) or 'permission denied for function' in why(res))) or f['n'] in SOFT, res)
res = as_user(IDS['owner'], "select admin_two_step() as r", aal='aal1')
t('owner before second step is told a second step is required', res[0]['r'] == {'enrolled': False, 'required': True, 'passed': False}, res)
t('has_perm is false before the second step', as_user(IDS['owner'], "select has_perm('money.read') as r", aal='aal1')[0]['r'] is False)
t('has_perm is true after it', as_user(IDS['owner'], "select has_perm('money.read') as r")[0]['r'] is True)

# 4. roles cannot go beyond their permissions (fully signed in, fresh code)
grants = {r['key']: r['permissions'] for r in q("select key, permissions from admin_roles")}
checked = 0
for role in ['admin', 'finance', 'moderator', 'support', 'editor', 'translator', 'analyst']:
    have = set(grants[role])
    for f in fns:
        perms = set(f['perms'])
        if not perms or perms & have or f['n'] in SOFT or f['n'] == 'admin_overview': continue   # the overview is for everyone on the team (its money number has its own check)
        res = as_user(IDS[role], call(f)); checked += 1
        t(f"{role} refused: {f['n']} (needs {sorted(perms)})", refused(res) and 'not_allowed' in why(res), res)
t('role checks actually ran', checked > 100, checked)
res = as_user(IDS['analyst'], "select admin_overview() as r")
t('overview for a role without money access leaves the money number out', res[0]['r']['cashouts_waiting'] is None, res)
for fn in ['admin_overview', 'admin_roles_list']:
    res = as_user(IDS['owner'], f"select {fn}() as r", aal='aal1'); t(f'{fn} refused before the second step', refused(res), res)
res = as_user(IDS['admin'], "select count(*) n from gifts where not active or true", aal='aal1'); n1 = res[0]['n']
t('catalogue: before the second step only what the app shows everyone', n1 == q("select count(*) n from gifts where active")[0]['n'], res)
t('no role except owner can manage the team', all('staff.manage' not in grants[r] and '*' not in grants[r] for r in grants if r != 'owner'), grants)
t('moderator, support, editor, translator and analyst cannot see money', all('money.read' not in grants[r] for r in ['moderator', 'support', 'editor', 'translator', 'analyst']))

# 5. sensitive actions need a fresh authenticator code, even for the owner
sens = [f for f in fns if f['fresh']]
t('sensitive actions are marked', {f['n'] for f in sens} == {'admin_cashout_decline', 'admin_catalog_save', 'admin_config_set', 'admin_email_template_remove', 'admin_email_template_save', 'admin_staff_save', 'admin_two_step_reset', 'admin_user_set'}, [f['n'] for f in sens])
for f in sens:
    res = as_user(IDS['owner'], call(f), code_age=3600)
    t(f"old code refused: {f['n']}", refused(res) and 'fresh_code_needed' in why(res), res)
    res = as_user(IDS['owner'], call(f), code_age=30)
    t(f"fresh code passes the check: {f['n']}", 'fresh_code_needed' not in why(res) and 'not_allowed' not in why(res), res)
t('two_step_fresh false with an old code', as_user(IDS['finance'], "select two_step_fresh() as r", code_age=601)[0]['r'] is False)
t('two_step_fresh true with a new code', as_user(IDS['finance'], "select two_step_fresh() as r", code_age=20)[0]['r'] is True)
t('two_step_fresh false with only the email code', as_user(IDS['finance'], "select two_step_fresh() as r", aal='aal1')[0]['r'] is False)
res = as_user(IDS['finance'], "select set_config('request.jwt.claims', '{\"sub\":\"%s\",\"role\":\"authenticated\",\"aal\":\"aal1\",\"amr\":[{\"method\":\"totp\",\"timestamp\":9999999999}]}', true); select two_step_fresh() as r" % IDS['finance'])
t('a session that is not at the second level is never fresh', res[0]['r'] is False, res)

# 6. the security settings themselves: owner only
res = as_user(IDS['admin'], "select admin_config_set('admin_two_step_required', 'false'::jsonb)")
t('an admin cannot switch off compulsory two-step', refused(res) and 'not_allowed' in why(res), res)
res = as_user(IDS['admin'], "select admin_config_set('admin_recheck_seconds', '3600'::jsonb)")
t('an admin cannot stretch the fresh-code window', refused(res) and 'not_allowed' in why(res), res)
t('compulsory two-step is on', q("select value from app_config where key='admin_two_step_required'")[0]['value'] is True)
t('real payments are still off (test mode on)', q("select value from app_config where key='test_payments_on'")[0]['value'] is True)

# 7. going round the functions: straight at the tables
for role in ['outsider', 'analyst', 'admin', 'owner']:
    u = IDS[role]
    for name, sql in [('change a setting', "update app_config set value='false'::jsonb where key='admin_two_step_required' returning key"),
                      ('add themselves to the team', f"insert into staff (email, role_key) values ('sec-hack@admintest.invalid','owner') returning email"),
                      ('give themselves a role', f"update staff set role_key='owner' where user_id='{u}' returning email"),
                      ('change a role\'s permissions', "update admin_roles set permissions='{*}' where key='analyst' returning key"),
                      ('write to the money ledger', f"insert into currency_transactions (user_id, currency, amount, kind, idempotency_key) values ('{u}','coins',100000,'admin_adjust','sec-hack-{role}') returning id"),
                      ('edit a cash-out', "update cash_outs set status='sent' where true returning id"),
                      ('delete the audit log', "delete from admin_audit_log where true returning id"),
                      ('write to the audit log', "insert into admin_audit_log (action) values ('fake') returning id"),
                      ('change a plan price', "update plans set active=false where true returning key"),
                      ('read the team list', "select email from staff"),
                      ('read cash-outs of others', f"select id from cash_outs where user_id <> '{u}'"),
                      ('read reports of others', f"select id from reports where reporter_id <> '{u}'"),
                      ('read website enquiries', "select id from site_enquiries")]:
        res = as_user(u, sql)
        t(f"{role} cannot {name} directly", refused(res) or res == [], res)
t('nobody was added by the direct attempts', q("select count(*) n from staff where email='sec-hack@admintest.invalid'")[0]['n'] == 0)
res = as_user(IDS['analyst'], "select count(*) n from admin_audit_log")
t('analyst (no audit permission) sees no audit rows', res[0]['n'] == 0, res)
res = as_user(IDS['admin'], "select count(*) n from admin_audit_log", aal='aal1')
t('admin before the second step sees no audit rows', res[0]['n'] == 0, res)
res = as_user(IDS['admin'], "select count(*) n from admin_audit_log")
t('admin after the second step sees the audit log', res[0]['n'] > 0, res)
for tbl in ['app_config', 'staff', 'currency_transactions', 'admin_audit_log', 'profiles']:
    res = as_user(None, f"truncate {tbl}"); t(f"visitor cannot truncate {tbl}", refused(res) and 'permission denied' in why(res), res)
    res = as_user(IDS['owner'], f"truncate {tbl}"); t(f"signed-in owner cannot truncate {tbl}", refused(res) and 'permission denied' in why(res), res)
t('no leftover table rights', q("select count(*) n from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')")[0]['n'] == 0)
t('every table has row-level security', q("select count(*) n from pg_class c where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity")[0]['n'] == 0)
anon = [r['n'] for r in q("select p.oid::regprocedure::text n from pg_proc p where pronamespace='public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') order by 1")]
# the waiting-list pair belongs to the public website (built in another branch); it is meant to be open to visitors
PUBLIC_SITE = {'site_enquiry_send(text,text,text,text,text)', 'site_public(text,text,text)', 'site_waitlist_join(text,boolean,text,text,text,text,text,text)', 'site_waitlist_leave(uuid)'}
t('visitors can call only the public-website functions', set(anon) <= PUBLIC_SITE, anon)
t('visitors cannot call the server-only helpers', all(not r['x'] for r in q("select has_function_privilege('authenticated', p.oid, 'execute') x from pg_proc p where pronamespace='public'::regnamespace and proname in ('uid_has_perm','uid_needs_two_step','claim_cashout','audit_write','site_publish_now','suspensions_expire','site_publish_due')")))

# 8. suspended or removed staff lose access at once
q(f"update staff set active=false where user_id='{IDS['finance']}'")
res = as_user(IDS['finance'], "select admin_money_overview()")
t('switched-off staff are refused straight away', refused(res) and 'not_allowed' in why(res), res)

clean()
print(f'{ok} / {ok + bad} passed'); sys.exit(1 if bad else 0)
