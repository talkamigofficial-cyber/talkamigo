# Admin website part 3 (2 Dec 2026): catalogue, reports, website content. Run: python3 supabase/tests/admin_catalogue_site_test.py
from sbq import q, as_user
O='aaaaaaa4-0000-4000-8000-000000000001'; E='aaaaaaa4-0000-4000-8000-000000000002'; T='aaaaaaa4-0000-4000-8000-000000000003'; M='aaaaaaa4-0000-4000-8000-000000000004'; U='aaaaaaa4-0000-4000-8000-000000000005'; V='aaaaaaa4-0000-4000-8000-000000000006'
ALL=[O,E,T,M,U,V]; IDS="('"+"','".join(ALL)+"')"
R=[]
def t(name, got, want, absent=False):
  ok = (want not in str(got)) if absent else (want in str(got)); R.append(ok); print(('PASS' if ok else 'FAIL'), name, '->', str(got)[:170])
def clean():
  q(f"""delete from staff where email like '%@admintest4.invalid'; delete from reports where reporter_id in {IDS} or target_user in {IDS};
        delete from site_content where slug like 'zz-test-%'; delete from site_enquiries where email like '%@admintest4.invalid'; delete from gifts where key like 'zz_test%';
        delete from profile_private where id in {IDS}; delete from profiles where id in {IDS}; delete from auth.users where id in {IDS};
        delete from admin_audit_log where actor in {IDS} or target like 'zz_test%' or target like '%@admintest4.invalid';""")
clean()
rows=",".join(f"('{i}','authenticated','authenticated','{e}@admintest4.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000')"
  for i,e in [(O,'owner'),(E,'editor'),(T,'translator'),(M,'moderator'),(U,'user'),(V,'viewer')])
q(f"insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values {rows};")
for i,n in [(U,'u'),(V,'v')]: as_user(i,f"select complete_signup('admintest4_{n}','Test {n}','1990-01-01','FR',null,true,'woman');")
q(f"insert into staff (email, role_key, user_id) values ('owner@admintest4.invalid','owner','{O}'),('editor@admintest4.invalid','editor','{E}'),('translator@admintest4.invalid','translator','{T}'),('moderator@admintest4.invalid','moderator','{M}');")
settings=q("select data from site_settings")[0]['data']

# catalogue
t('anyone reads active gifts', as_user(None,"select count(*) as n from gifts;"), "'n': 8")
t('anyone reads plans', as_user(None,"select count(*) as n from plans;"), "'n': 3")
t('user cannot write gifts', as_user(U,"update gifts set coins=4 where key='crown';"), 'permission denied')
t('user cannot use the save function', as_user(U,"""select admin_catalog_save('gifts','{"key":"zz_test","name":"X","coins":4}');"""), 'not_allowed')
t('editor cannot change prices', as_user(E,"""select admin_catalog_save('gifts','{"key":"zz_test","name":"X","coins":4}');"""), 'not_allowed')
t('owner adds a gift', as_user(O,"""select admin_catalog_save('gifts','{"key":"zz_test","name":"Test gift","emoji":"🎁","coins":40,"category":"seasonal"}') as g;"""), "'coins': 40")
t('gift price must be a multiple of 4', as_user(O,"""select admin_catalog_save('gifts','{"key":"zz_test","name":"Test gift","coins":42}');"""), 'violates check')
t('owner switches the gift off', as_user(O,"""select admin_catalog_save('gifts','{"key":"zz_test","name":"Test gift","coins":40,"active":false}') as g;"""), "'active': False")
t('switched-off gift hidden from the app', as_user(U,"select count(*) as n from gifts where key='zz_test';"), "'n': 0")
t('gift changes audited', q("select count(*) as n from admin_audit_log where target='zz_test';"), "'n': 2")
t('plans cannot be invented', as_user(O,"""select admin_catalog_save('plans','{"key":"gold","name":"Gold"}');"""), 'unknown_key')
t('unknown list refused', as_user(O,"""select admin_catalog_save('staff','{"key":"x"}');"""), 'unknown_list')

# reports
t('signed-out cannot report', as_user(None,f"select report_create('profile','{V}','spam');"), 'permission denied')
t('user reports a profile', as_user(U,f"select report_create('profile','{V}','harassment','Rude messages','{V}') as id;"), "'id': '")
t('same report twice = one', q(f"select count(*) as n from reports where reporter_id='{U}';") if as_user(U,f"select report_create('profile','{V}','harassment','again','{V}');") else '', "'n': 1")
t('danger is top priority', as_user(U,f"select report_create('message','zz1','danger',null,'{V}', '{{\"messages\":[\"help\"]}}') as id;") and q(f"select severity from reports where target_id='zz1';"), "'severity': 1")
t('cannot report yourself', as_user(U,f"select report_create('profile','{U}','spam',null,'{U}');"), 'not_yourself')
t('bad reason refused', as_user(U,f"select report_create('profile','x','boring',null,'{V}');"), 'violates check')
t('reporter sees own reports only', as_user(V,"select count(id) as n from reports;"), "'n': 0")
t('user cannot open the queue', as_user(U,"select admin_reports();"), 'not_allowed')
t('editor cannot open the queue', as_user(E,"select admin_reports();"), 'not_allowed')
t('moderator sees the queue, danger first', as_user(M,"select admin_reports()->0->>'reason' as r;"), 'danger')
rid=q(f"select id from reports where target_id='zz1';")[0]['id']
t('decision needs a reason', as_user(M,f"select admin_report_decide('{rid}','actioned','');"), 'reason_required')
t('moderator decides', as_user(M,f"select admin_report_decide('{rid}','actioned','Account suspended 7 days');"), 'admin_report_decide')
t('decided twice refused', as_user(M,f"select admin_report_decide('{rid}','dismissed','changed my mind');"), 'not_open')
t('reporter cannot read the team decision', as_user(U,f"select decision from reports where id='{rid}';"), 'permission denied')
t('reporter sees the status', as_user(U,f"select status from reports where id='{rid}';"), 'actioned')
t('decision audited', q(f"select count(*) as n from admin_audit_log where action='report.actioned' and target='{rid}';"), "'n': 1")

# website
D='{"title":"Test page","blocks":[{"type":"text","text":"Hello"}]}'
t('user cannot create a page', as_user(U,f"select admin_site_save(null,'page','zz-test-a','en','{D}');"), 'not_allowed')
t('translator cannot create English', as_user(T,f"select admin_site_save(null,'page','zz-test-a','en','{D}');"), 'not_allowed')
t('title required', as_user(E,"select admin_site_save(null,'page','zz-test-a','en','{\"blocks\":[]}');"), 'title_required')
pid=as_user(E,f"select admin_site_save(null,'page','zz-test-a','en','{D}') as id;")[0]['id']
t('editor creates a draft', pid, '-')
t('draft is NOT public', as_user(None,"select site_public('page','zz-test-a') as s;"), 'Test page', absent=True)
t('direct table read blocked', as_user(None,"select count(*) from site_content;"), 'permission denied')
t('translator cannot publish', as_user(T,f"select admin_site_publish('{pid}');"), 'not_allowed')
t('editor publishes', as_user(E,f"select admin_site_publish('{pid}');"), 'admin_site_publish')
t('published page is public', as_user(None,"select site_public('page','zz-test-a') as s;"), 'Hello')
t('public answer includes plans', as_user(None,"select jsonb_array_length(site_public()->'plans') as n;"), "'n': 3")
as_user(E,f"""select admin_site_save('{pid}','page','zz-test-a','en','{{"title":"Second","blocks":[]}}');""")
t('new draft does not change the live page', as_user(None,"select site_public('page','zz-test-a') as s;"), 'Hello')
t('list says it has unpublished changes', as_user(E,"select admin_site_list() as l;"), "'changed': True")
as_user(E,f"select admin_site_publish('{pid}');")
t('second version live', as_user(None,"select site_public('page','zz-test-a') as s;"), 'Second')
t('two versions kept', as_user(E,f"select jsonb_array_length(admin_site_get('{pid}')->'versions') as n;"), "'n': 2")
as_user(E,f"select admin_site_publish('{pid}','restore',1);"); as_user(E,f"select admin_site_publish('{pid}');")
t('rollback to version 1 works', as_user(None,"select site_public('page','zz-test-a') as s;"), 'Hello')
fr=as_user(T,f"""select admin_site_save(null,'page','zz-test-a','fr','{{"title":"Page test","blocks":[{{"type":"text","text":"Bonjour"}}]}}') as id;""")[0]['id']
t('translator saves French', fr, '-')
t('French falls back to English until published', as_user(None,"select site_public('page','zz-test-a','fr') as s;"), 'Hello')
as_user(E,f"select admin_site_publish('{fr}');")
t('French visitors get French', as_user(None,"select site_public('page','zz-test-a','fr') as s;"), 'Bonjour')
as_user(E,f"""select admin_site_save('{pid}','page','zz-test-a','en','{{"title":"Timed","blocks":[]}}', now() - interval '1 minute');""")
t('scheduled publishing', q("select site_publish_due();") and as_user(None,"select site_public('page','zz-test-a') as s;"), 'Timed')
t('unpublish hides it', as_user(E,f"select admin_site_publish('{pid}','unpublish');") and as_user(None,"select site_public('page','zz-test-a','de') as s;"), 'Timed', absent=True)
t('translator cannot change site settings', as_user(T,"select admin_site_settings_set('{\"maintenance\":true}');"), 'not_allowed')
t('editor switches maintenance on', as_user(E,"select admin_site_settings_set('{\"maintenance\":true}');") and as_user(None,"select site_public()->'settings'->>'maintenance' as m;"), "'m': 'true'")
t('website changes audited', q(f"select count(*) as n from admin_audit_log where actor='{E}' and action like 'website.%';"), "'n': ")
t('visitor sends an enquiry', as_user(None,"select site_enquiry_send('Ana','ana@admintest4.invalid','Hello, a question about Plus');"), 'site_enquiry_send')
t('bad email refused', as_user(None,"select site_enquiry_send('Ana','nope','Hello there friend');"), 'violates check')
t('visitor cannot read enquiries', as_user(None,"select count(*) from site_enquiries;"), 'permission denied')
t('moderator cannot read enquiries', as_user(M,"select admin_enquiries();"), 'not_allowed')
t('editor reads enquiries', as_user(E,"select admin_enquiries() as e;"), 'ana@admintest4.invalid')
import json
q(f"update site_settings set data='{json.dumps(settings)}'::jsonb;")
clean()
print(sum(R),'/',len(R),'passed')
