# Teacher earnings with fake money (30 Nov 2026)
import threading
from sbq import q, as_user
T='66666666-6666-6666-6666-666666666666'; X='77777777-7777-7777-7777-777777777777'
R=[]
def t(name, got, want):
  ok = want in str(got); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"delete from teacher_earnings where teacher_id in ('{T}','{X}'); delete from teacher_payouts where teacher_id in ('{T}','{X}'); delete from lesson_purchases where teacher_id in ('{T}','{X}'); delete from payout_accounts where user_id in ('{T}','{X}'); delete from auth.users where id in ('{T}','{X}');")
clean()
q(f"""insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values
 ('{T}','authenticated','authenticated','earn-t@test.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000'),
 ('{X}','authenticated','authenticated','earn-x@test.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000');""")
as_user(T,"select complete_signup('earn_t','Tea','1990-01-01','FR',null,true,'woman'); select set_languages('{fr}','[{\"code\":\"en\",\"level\":\"B1\"}]'); select finish_signup();")
t('sale before sign-up finished refused', as_user(X,"select simulate_lesson_sale();"), 'no_profile')
t('one fake sale: 99c, teacher 70% of what is left', as_user(T,"select simulate_lesson_sale('Test lesson') as r;"), "'teacher_minor': 49")
for _ in range(2): as_user(T,"select simulate_lesson_sale();")
t('earnings add up (3 x 49)', as_user(T,"select my_earnings()->>'available' as a, my_earnings()->>'sold' as s;"), "'a': '147', 's': '3'")
t('others cannot see my earnings', as_user(X,f"select count(*) as n from teacher_earnings where teacher_id='{T}';"), "'n': 0")
t('cannot write earnings directly', as_user(T,f"insert into teacher_earnings (teacher_id,amount_minor,currency,kind) values ('{T}',100000,'eur','admin_adjust');"), 'permission denied')
t('no payout without Stripe account', q(f"select start_teacher_payout('{T}');"), 'payout_account_not_ready')
q(f"insert into payout_accounts (user_id, stripe_account_id, country, payouts_enabled, details_submitted) values ('{T}','acct_test_earn','FR',true,true);")
out=[]
def go(): out.append(str(q(f"select (start_teacher_payout('{T}')).amount_minor as a;")))
th=[threading.Thread(target=go) for _ in range(4)]; [x.start() for x in th]; [x.join() for x in th]
t('4 payouts at once -> exactly 1 (147)', sum("'a': 147" in o for o in out), '1')
t('balance now 0', as_user(T,"select my_earnings()->>'available' as a;"), "'a': '0'")
t('teacher not listed while a payout is in progress', q(f"select count(*) as n from teachers_to_pay() x where x='{T}';"), "'n': 0")
t('students cannot call the server-only function', as_user(T,f"select start_teacher_payout('{T}');"), 'permission denied')
q(f"update app_config set value='false' where key='test_payments_on';")
t('fake sales blocked once test mode is off', as_user(T,"select simulate_lesson_sale();"), 'test_payments_off')
q(f"update app_config set value='true' where key='test_payments_on';")
clean()
print(sum(R),'/',len(R),'passed')
