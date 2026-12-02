# Admin website part 2 (2 Dec 2026): money pages, declining a cash-out, user detail, suspension, plan/teacher changes.
# Run: python3 supabase/tests/admin_money_users_test.py
from sbq import q, as_user
O='aaaaaaa2-0000-4000-8000-000000000001'; F='aaaaaaa2-0000-4000-8000-000000000002'; S='aaaaaaa2-0000-4000-8000-000000000003'; U='aaaaaaa2-0000-4000-8000-000000000004'; V='aaaaaaa2-0000-4000-8000-000000000005'; A='aaaaaaa2-0000-4000-8000-000000000006'; M='aaaaaaa2-0000-4000-8000-000000000007'
ALL=[O,F,S,U,V,A,M]; IDS="('"+"','".join(ALL)+"')"
R=[]
def t(name, got, want, absent=False):
  ok = (want not in str(got)) if absent else (want in str(got)); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"""delete from staff where email like '%@admintest2.invalid'; delete from currency_transactions where user_id in {IDS}; delete from cash_outs where user_id in {IDS};
        delete from payout_accounts where user_id in {IDS}; delete from user_suspensions where user_id in {IDS}; delete from user_languages where user_id in {IDS};
        delete from profile_private where id in {IDS}; delete from profiles where id in {IDS}; delete from auth.users where id in {IDS};
        delete from admin_audit_log where actor in {IDS} or target like '%@admintest2.invalid' or target in {IDS};""")
clean()
rows=",".join(f"('{i}','authenticated','authenticated','{e}@admintest2.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000')"
  for i,e in [(O,'owner'),(F,'finance'),(S,'support'),(U,'user'),(V,'viewer'),(A,'admin'),(M,'moderator')])
q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values {rows};")
for i,n in [(F,'f'),(S,'s'),(U,'u'),(V,'v')]: as_user(i,f"select complete_signup('admintest2_{n}','Test {n}','1990-01-01','FR',null,true,'woman');")
q(f"insert into staff (email, role_key, user_id) values ('owner@admintest2.invalid','owner','{O}'),('finance@admintest2.invalid','finance','{F}'),('support@admintest2.invalid','support','{S}'),('admin@admintest2.invalid','admin','{A}'),('moderator@admintest2.invalid','moderator','{M}');")
q(f"update profiles set signup_done=true where id in {IDS};")
q(f"insert into payout_accounts (user_id, stripe_account_id, country, payouts_enabled, details_submitted) values ('{U}','acct_test_admin2_u','FR',true,true),('{F}','acct_test_admin2_f','FR',true,true);")
q(f"""insert into currency_transactions (user_id,currency,amount,kind,available_at,idempotency_key) values
 ('{U}','diamonds',2000,'gift_received',now()-interval '40 days','a2-1'), ('{U}','coins',310,'purchase',now(),'a2-2'),
 ('{F}','diamonds',1000,'gift_received',now()-interval '40 days','a2-3');""")
co=q(f"select (request_cashout('{U}', 1000)).id as id;")[0]['id']
cof=q(f"select (request_cashout('{F}', 1000)).id as id;")[0]['id']

# money: who can read
t('outsider cannot see money overview', as_user(U,"select admin_money_overview();"), 'not_allowed')
t('support cannot see money overview', as_user(S,"select admin_money_overview();"), 'not_allowed')
t('support cannot list cash-outs', as_user(S,"select admin_cashouts();"), 'not_allowed')
t('support cannot see teacher money', as_user(S,"select admin_teacher_money();"), 'not_allowed')
t('support cannot see lesson sales', as_user(S,"select admin_lesson_sales();"), 'not_allowed')
t('support cannot see teacher payouts', as_user(S,"select admin_teacher_payouts();"), 'not_allowed')
t('not signed in: nothing', as_user(None,"select admin_money_overview();"), 'permission denied')
t('finance sees overview', as_user(F,"select admin_money_overview() ? 'coins_outstanding' as ok;"), "'ok': True")
t('finance sees the cash-out with the name', as_user(F,"select admin_cashouts() as c;"), 'admintest2_u')
t('own cash-out is marked mine', as_user(F,f"select (select x->>'mine' from jsonb_array_elements(admin_cashouts()) x where x->>'id'='{cof}') as mine;"), "'mine': 'true'")
t('finance sees teacher money', as_user(F,"select jsonb_typeof(admin_teacher_money()) as k;"), 'array')
t('finance sees lesson sales', as_user(F,"select jsonb_typeof(admin_lesson_sales(5)) as k;"), 'array')

# money: decline
t('support cannot decline', as_user(S,f"select admin_cashout_decline('{co}','not allowed to');"), 'not_allowed')
t('user cannot decline own', as_user(U,f"select admin_cashout_decline('{co}','let me have it');"), 'not_allowed')
t('reason is required', as_user(F,f"select admin_cashout_decline('{co}','  ');"), 'reason_required')
t('finance cannot decline own', as_user(F,f"select admin_cashout_decline('{cof}','my own cash-out');"), 'not_your_own')
t('balance before decline', q(f"select sum(amount) as a from currency_transactions where user_id='{U}' and currency='diamonds';"), '1000')
t('finance declines', as_user(F,f"select admin_cashout_decline('{co}','Name does not match the bank');"), 'admin_cashout_decline')
t('cash-out is cancelled with the reason', q(f"select status, failure from cash_outs where id='{co}';"), 'Name does not match')
t('Diamonds are back', q(f"select sum(amount) as a from currency_transactions where user_id='{U}' and currency='diamonds';"), '2000')
t('second decline refused', as_user(F,f"select admin_cashout_decline('{co}','again please');"), 'not_in_review')
t('Diamonds returned only once', q(f"select count(*) as n from currency_transactions where idempotency_key='cashout_return:{co}';"), "'n': 1")
t('declined one cannot be approved', q(f"select claim_cashout('{co}','{F}');"), 'not_in_review')
t('decline is in the audit log', q(f"select count(*) as n from admin_audit_log where target='{co}' and actor='{F}';"), "'n': 1")
t('support cannot approve (claim)', q(f"select claim_cashout('{cof}','{S}');"), 'not_allowed')
t('browser cannot call claim', as_user(F,f"select claim_cashout('{cof}','{F}');"), 'permission denied')
t('owner can approve (claim)', q(f"select (claim_cashout('{cof}','{O}')).status as s;"), 'sending')

# users: detail
t('outsider cannot open a user', as_user(U,f"select admin_user('{V}');"), 'not_allowed')
t('support opens a user', as_user(S,f"select admin_user('{U}')->'profile'->>'username' as n;"), 'admintest2_u')
t('support sees the age, not the birthday', as_user(S,f"select admin_user('{U}') as u;"), "'age': 36")
t('birthday itself is not there', as_user(S,f"select admin_user('{U}') as u;"), '1990-01-01', absent=True)
t('support does NOT see money', as_user(S,f"select admin_user('{U}')->'money' as m;"), "'m': None")
t('finance sees balances', as_user(F,f"select admin_user('{U}')->'money'->>'coins' as c;"), "'c': '310'")
t('unknown user', as_user(S,"select admin_user('00000000-0000-4000-8000-00000000dead');"), 'no_such_user')

# users: suspend
t('finance cannot suspend', as_user(F,f"select admin_user_suspend('{V}','Spam in chats');"), 'not_allowed')
t('support cannot suspend', as_user(S,f"select admin_user_suspend('{V}','Spam in chats');"), 'not_allowed')
t('user cannot suspend', as_user(U,f"select admin_user_suspend('{V}','I do not like them');"), 'not_allowed')
t('reason required', as_user(A,f"select admin_user_suspend('{V}','');"), 'reason_required')
t('cannot suspend yourself', as_user(A,f"select admin_user_suspend('{A}','testing myself');"), 'not_yourself')
t('cannot suspend staff', as_user(A,f"select admin_user_suspend('{F}','finance person');"), 'is_staff')
t('before: others see the profile', as_user(U,f"select count(*) as n from profiles where id='{V}';"), "'n': 1")
t('admin suspends for 7 days', as_user(A,f"select admin_user_suspend('{V}','Spam in chats', 7);"), 'admin_user_suspend')
t('sign-in is blocked', q(f"select banned_until > now() + interval '6 days' as b from auth.users where id='{V}';"), "'b': True")
t('after: others no longer see the profile', as_user(U,f"select count(*) as n from profiles where id='{V}';"), "'n': 0")
t('they cannot lift it themselves', as_user(V,f"update profiles set suspended=false where id='{V}';"), 'not_allowed')
t('suspending twice refused', as_user(A,f"select admin_user_suspend('{V}','Spam again');"), 'already_suspended')
t('list shows suspended', as_user(A,"select admin_users('admintest2_v') as r;"), "'suspended': True")
t('detail shows the reason and who', as_user(A,f"select admin_user('{V}')->'suspensions' as s;"), 'admin@admintest2.invalid')
t('suspension audited', q(f"select count(*) as n from admin_audit_log where action='user.suspended' and target='{V}' and actor='{A}';"), "'n': 1")
t('expiry job leaves an active one alone', q(f"select suspensions_expire(); select suspended from profiles where id='{V}';"), "True")
t('moderator can suspend too', as_user(M,f"select admin_user_suspend('{U}','Rude in a room', 1);") and as_user(M,f"select admin_user_unsuspend('{U}','Was a mistake');"), 'admin_user_unsuspend')
t('finance cannot lift', as_user(F,f"select admin_user_unsuspend('{V}','they asked nicely');"), 'not_allowed')
t('admin lifts it', as_user(A,f"select admin_user_unsuspend('{V}','Appeal accepted');"), 'admin_user_unsuspend')
t('sign-in works again', q(f"select banned_until from auth.users where id='{V}';"), 'None')
t('profile is visible again', as_user(U,f"select count(*) as n from profiles where id='{V}';"), "'n': 1")
t('lifting twice refused', as_user(A,f"select admin_user_unsuspend('{V}','again please');"), 'not_suspended')
q(f"insert into user_suspensions (user_id, reason, until) values ('{V}','old one', now() - interval '1 hour'); update profiles set suspended=true where id='{V}';")
t('a timed suspension that ran out is cleared by the job', q(f"select suspensions_expire(); select suspended from profiles where id='{V}';"), "False")

# users: plan / teacher
t('finance cannot change a plan', as_user(F,f"select admin_user_set('{U}','plan','plus','gift from us');"), 'not_allowed')
t('moderator cannot change a plan', as_user(M,f"select admin_user_set('{U}','plan','plus','gift from me');"), 'not_allowed')
t('user cannot give themselves Plus', as_user(U,f"select admin_user_set('{U}','plan','plus','I want it');"), 'not_allowed')
t('reason required for plan', as_user(A,f"select admin_user_set('{U}','plan','plus','');"), 'reason_required')
t('bad plan refused', as_user(A,f"select admin_user_set('{U}','plan','gold','support gesture');"), 'bad_value')
t('other fields refused', as_user(A,f"select admin_user_set('{U}','role','admin','make them admin');"), 'bad_field')
t('admin sets Plus', as_user(A,f"select admin_user_set('{U}','plan','plus','Goodwill after a bug');"), 'admin_user_set')
t('plan changed', q(f"select plan from profiles where id='{U}';"), 'plus')
t('same value again refused', as_user(A,f"select admin_user_set('{U}','plan','plus','Goodwill after a bug');"), 'no_change')
t('admin approves teacher', as_user(A,f"select admin_user_set('{U}','is_teacher','true','ID and experience checked');"), 'admin_user_set')
t('teacher flag set', q(f"select is_teacher from profiles where id='{U}';"), 'True')
t('plan change audited with who + reason', q(f"select action, after from admin_audit_log where target='{U}' and actor='{A}' order by id;"), 'Goodwill after a bug')
t('history shows on the user page', as_user(A,f"select admin_user('{U}')->'history' as h;"), 'ID and experience checked')
q(f"update cash_outs set status='cancelled' where id='{cof}';")
clean()
print(sum(R),'/',len(R),'passed')
