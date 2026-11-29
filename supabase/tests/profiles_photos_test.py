from sbq import q, as_user
A='11111111-1111-1111-1111-111111111111'; B='22222222-2222-2222-2222-222222222222'
def err(x): return x if isinstance(x,list) else (x.get('message') if isinstance(x,dict) else str(x)[:200])
q(f"delete from auth.users where id in ('{A}','{B}'); insert into auth.users (id,aud,role,email,instance_id,email_confirmed_at) values ('{A}','authenticated','authenticated','a@test.local','00000000-0000-0000-0000-000000000000',now()),('{B}','authenticated','authenticated','b@test.local','00000000-0000-0000-0000-000000000000',now());")
as_user(A,"select complete_signup('sam_t1','Sam','1999-03-14','GB','London');"); as_user(B,"select complete_signup('bea_t1','Bea','1995-01-01','FR');")
R=[]
def t(n,res,exp): s=str(err(res)); ok=exp in s; R.append(ok); print('PASS' if ok else 'FAIL',n,'->',s[:150])
t('A saves interests/details/gender', as_user(A,"""update profiles set interests='{Music,Travel}', details='{"job":"Designer"}', gender='man', bio='Hi' where id=auth.uid() returning gender;"""), "'man'")
t('bad gender refused', as_user(A,"update profiles set gender='robot' where id=auth.uid();"), 'check')
t('foreign avatar link refused', as_user(A,"update profiles set avatar_url='https://evil.example/x.jpg' where id=auth.uid();"), 'check')
t('own storage avatar ok', as_user(A,f"update profiles set avatar_url='https://geocnrdnmcvadmbfnuyn.supabase.co/storage/v1/object/public/avatars/{A}/a.jpg' where id=auth.uid() returning 1 as ok;"), "'ok': 1")
t('upload into own folder', as_user(A,f"insert into storage.objects (bucket_id,name,owner) values ('avatars','{A}/test.jpg','{A}') returning 1 as ok;"), "'ok': 1")
t('upload into someone else folder refused', as_user(A,f"insert into storage.objects (bucket_id,name,owner) values ('avatars','{B}/test.jpg','{A}');"), 'row-level security')
t('B cannot delete A photo', as_user(B,f"delete from storage.objects where bucket_id='avatars' and name='{A}/test.jpg' returning 1;"), '[]')
print('cleanup', err(q(f"delete from storage.objects where bucket_id='avatars' and name like '{A}/%'; delete from auth.users where id in ('{A}','{B}');")))
print(sum(R),'/',len(R))
