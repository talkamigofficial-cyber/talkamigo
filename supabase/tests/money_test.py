# Money rules on the server (30 Nov 2026): one cash-out at a time, holds, limits, claim-before-send.
import threading, json
from sbq import q, as_user
U='44444444-4444-4444-4444-444444444444'; T='55555555-5555-5555-5555-555555555555'
R=[]
def t(name, got, want):
  ok = want in str(got); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:160])
def clean():
  q(f"delete from currency_transactions where user_id in ('{U}','{T}'); delete from cash_outs where user_id in ('{U}','{T}'); delete from payout_accounts where user_id in ('{U}','{T}'); delete from staff where email like 'money-%@test.invalid'; delete from auth.users where id in ('{U}','{T}');")
clean()
q(f"""insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values
 ('{U}','authenticated','authenticated','money-u@test.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000'),
 ('{T}','authenticated','authenticated','money-t@test.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000');""")
as_user(U,"select complete_signup('money_u','Mo','1990-01-01','FR',null,true,'man');")
as_user(T,"select complete_signup('money_t','Team','1990-01-01','FR',null,true,'woman');")
q(f"update profiles set role='team' where id='{U}';")   # an old-style team profile with NO money permission
q(f"insert into staff (email, role_key, user_id) values ('money-t@test.invalid','finance','{T}'), ('money-u@test.invalid','support','{U}');")
q(f"insert into payout_accounts (user_id, stripe_account_id, country, payouts_enabled, details_submitted) values ('{U}','acct_test_money_u','FR',true,true);")
q(f"""insert into currency_transactions (user_id,currency,amount,kind,available_at,idempotency_key) values
 ('{U}','diamonds',1500,'gift_received',now()-interval '20 days','t1'),
 ('{U}','diamonds',5000,'gift_received',now()+interval '10 days','t2');""")
t('pending Diamonds not counted', q(f"select coalesce(sum(amount),0) as a from currency_transactions where user_id='{U}' and (amount<0 or available_at<=now());"), "1500")
t('wrong tier refused', q(f"select request_cashout('{U}', 1234);"), 'bad_tier')
t('5000 refused (only 1500 available)', q(f"select request_cashout('{U}', 5000);"), 'not_enough_available')
# 5 at the same time
out=[]
def go(): out.append(str(q(f"select (request_cashout('{U}', 1000)).status as s;")))
th=[threading.Thread(target=go) for _ in range(5)]; [x.start() for x in th]; [x.join() for x in th]
t('5 taps at once -> only 1 cash-out', sum('review' in o for o in out), '1')
t('ledger never negative', q(f"select sum(amount) filter (where amount<0 or available_at<=now()) as a from currency_transactions where user_id='{U}';"), "500")
co=q(f"select id from cash_outs where user_id='{U}';")[0]['id']
t('user cannot claim (team only fn)', as_user(U,f"select claim_cashout('{co}','{U}');"), 'permission denied')
t('support role cannot approve (needs money.approve)', q(f"select claim_cashout('{co}','{U}');"), 'not_allowed')
q(f"update staff set role_key='finance' where user_id='{U}';")
t('team cannot approve own', q(f"select claim_cashout('{co}','{U}');"), 'not_your_own')
t('team claims', q(f"select (claim_cashout('{co}','{T}')).status as s;"), 'sending')
t('second claim refused', q(f"select claim_cashout('{co}','{T}');"), 'not_in_review')
# monthly limit (2): add one more allowed then third refused
q(f"insert into currency_transactions (user_id,currency,amount,kind,available_at,idempotency_key) values ('{U}','diamonds',3000,'gift_received',now()-interval '20 days','t3');")
t('2nd cash-out this month ok', q(f"select (request_cashout('{U}', 1000)).status as s;"), 'review')
t('3rd cash-out this month refused', q(f"select request_cashout('{U}', 1000);"), 'monthly_limit')
t('user cannot read others cash-outs', as_user(T,f"select count(*) as n from cash_outs where user_id='{U}';"), "'n': 0")
t('user cannot write ledger', as_user(U,f"insert into currency_transactions (user_id,currency,amount,kind) values ('{U}','diamonds',99999,'admin_adjust');"), 'permission denied')
t('money rows block deleting the profile', q(f"delete from profiles where id='{U}';"), 'violates foreign key')
clean()
print(sum(R),'/',len(R),'passed')
