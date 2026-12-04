// Live check of "email a member" with the real network, the real dev backend and the real server function (team-email).
// Test people only (addresses ending in .invalid are recorded, never handed to the mail service). One real "sample" goes to the team inbox.
// Run: npm run build && node tests/live5.mjs [https://address]   (no address = serves ./dist locally)   SHOTS=/folder for screenshots
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { factorSql, secondStep } from './twostep.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const REF = 'geocnrdnmcvadmbfnuyn', SHOTS = process.env.SHOTS;
let URL_ = process.argv[2], server;
if (!URL_) { server = spawn('npx', ['vite', 'preview', '--port', '4321', '--strictPort'], { stdio: 'ignore', detached: true }); URL_ = 'http://localhost:4321'; await new Promise((r) => setTimeout(r, 2500)); }
const A = 'aaaaaaa5-0000-4000-8000-000000000001', U = 'aaaaaaa5-0000-4000-8000-000000000002', email = 'live5-support@admintest.invalid', IDS = `('${A}','${U}')`;
const code = String(100000 + Math.floor(Math.random() * 899999)), h = createHash('sha224').update(email + code).digest('hex');
function q(sql) { for (let i = 0; ; i++) { const out = execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
  `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' });
  if (out.includes('ThrottlerException') && i < 5) { execFileSync('sleep', ['15']); continue; } return JSON.parse(out); } }
const clean = () => q(`delete from staff where email='${email}'; delete from admin_emails where sent_by='${A}' or to_user in ${IDS}; delete from profile_private where id in ${IDS}; delete from profiles where id in ${IDS};
  delete from auth.users where id in ${IDS}; delete from admin_audit_log where actor in ${IDS} or target in ('${A}','${U}','${email}');`);
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
clean();
const blank = `'{"provider":"email","providers":["email"]}','{}','','','','','','',''`;
q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, recovery_token, recovery_sent_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token) values
   ('${A}','authenticated','authenticated','${email}',now(),now(),now(),'00000000-0000-0000-0000-000000000000','${h}',now(),${blank}),
   ('${U}','authenticated','authenticated','live5-user@admintest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000','',null,${blank});
   insert into auth.one_time_tokens (id,user_id,token_type,token_hash,relates_to,created_at,updated_at) values (gen_random_uuid(),'${A}','recovery_token','${h}','${email}',now(),now());
   insert into staff (email, role_key) values ('${email}','support');`);
q(factorSql(A));
q(`set local role authenticated; set local request.jwt.claims = '{"sub":"${U}","role":"authenticated"}'; select complete_signup('live5_user','Live Five','1992-05-05','FR',null,true,'woman');`);
q(`update profiles set signup_done=true where id='${U}';`);
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined });
try {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 950 } })).newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto(URL_); await page.fill('#email', email); await page.click('text=Email me a sign-in code');
  await page.fill('#code', code); await page.click('button:has-text("Sign in")'); await secondStep(page);
  await page.waitForSelector('nav a', { timeout: 20000 });
  await page.click('nav >> text=Users'); await page.fill('input[type=search]', 'live5_user'); await page.waitForSelector('tbody a:has-text("Live Five")');
  await page.click('tbody a:has-text("Live Five")'); await page.waitForSelector('button:has-text("Send an email")');
  await page.click('button:has-text("Send an email")'); await page.waitForSelector('.mailcard');
  await page.waitForFunction(() => document.querySelectorAll('#mail-about option').length > 1 && document.querySelector('#mail-message').value.length > 10, null, { timeout: 20000 }); await page.waitForTimeout(400);
  t('ready-written messages come from the database', (await page.$$eval('#mail-about option', (o) => o.length)) >= 9 && (await page.textContent('.mailcard')).includes('Hi Live Five,'));
  t('a message with blanks cannot be sent', await page.locator('button:has-text("Send email")').isDisabled());
  await page.fill('#mail-message', (await page.inputValue('#mail-message')).replace(/\[[^\]]*\]/, 'Your coins were added to your wallet this morning.'));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/email-write.png` });
  await page.click('button:has-text("Send email")'); await page.waitForSelector('.notice.ok', { timeout: 30000 });
  const row = q(`select status, to_email, sent_by, template, body from admin_emails where to_user='${U}'`);
  t('test person: recorded by the server, not handed to the mail service', row.length === 1 && row[0].status === 'test' && row[0].to_email === 'live5-user@admintest.invalid' && row[0].sent_by === A && row[0].template === 'reply', JSON.stringify(row));
  t('the audit log has a line for it', q(`select count(*) as n from admin_audit_log where actor='${A}' and action='email.test' and target='${U}'`)[0].n === 1);
  await page.waitForSelector('h2:has-text("Emails from the team")');
  t('the email shows on the member\'s page', (await page.textContent('.sentmail')).includes('Your question to TalkAmigo'));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/email-sent.png`, fullPage: true });

  const call = (body, how = {}) => page.evaluate(async ([body, how]) => {
    const k = Object.keys(sessionStorage)[0], s = JSON.parse(sessionStorage[k]), key = 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER', base = 'https://geocnrdnmcvadmbfnuyn.supabase.co';
    let tok = s.access_token;
    if (how.refresh) { const n = await fetch(base + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) }).then((r) => r.json());
      if (!n.access_token) return 'refresh failed ' + JSON.stringify(n).slice(0, 150); sessionStorage[k] = JSON.stringify({ ...s, ...n }); tok = n.access_token; }
    if (how.table) return fetch(base + '/rest/v1/' + how.table, { method: how.write ? 'POST' : 'GET', headers: { apikey: key, authorization: 'Bearer ' + (how.anon ? key : tok), 'content-type': 'application/json' }, body: how.write ? JSON.stringify(how.write) : undefined }).then(async (r) => r.status + ' ' + (await r.text()).slice(0, 160));
    return fetch(base + (how.path ?? '/functions/v1/team-email'), { method: 'POST', headers: { apikey: key, authorization: 'Bearer ' + (how.anon ? key : tok), 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => r.status + ' ' + (await r.text()).slice(0, 160));
  }, [body, how]);
  const good = { to_user: U, template: 'reply', subject: 'Your question to TalkAmigo', message: 'Thanks for getting in touch. Here is the answer to your question.' };
  let r;
  r = await call(good, { anon: true }); t('no sign-in: refused', r.startsWith('401'), r);
  r = await call({ ...good, message: 'Hello [name here], this still has a blank.' }); t('blanks refused by the server too', /^400 .*unfilled/.test(r), r);
  r = await call({ ...good, subject: 'x' }); t('empty subject refused', /^400 .*bad_subject/.test(r), r);
  r = await call({ ...good, to_user: '00000000-0000-4000-8000-000000000000' }); t('unknown person refused', /^404 /.test(r), r);
  r = await call({ ...good, enquiry: '00000000-0000-4000-8000-000000000000' }); t('two targets at once refused', /^400 .*bad_target/.test(r), r);
  r = await call({ ...good, template: 'nope' }); t('unknown ready-written message refused', /^400 .*bad_template/.test(r), r);
  r = await call({ p_actor: A, p_user: U, p_enquiry: null }, { path: '/rest/v1/rpc/admin_email_start' }); t('address look-up cannot be called from a browser', /^(401|403|404) /.test(r), r);
  r = await call({ p_actor: A, p_user: U, p_enquiry: null, p_email: 'x@y.zz', p_template: 'reply', p_subject: 's', p_body: 'b', p_status: 'sent', p_error: null }, { path: '/rest/v1/rpc/admin_email_done' }); t('the sent-mail record cannot be forged', /^(401|403|404) /.test(r), r);
  r = await call(null, { table: 'admin_emails', write: { to_email: 'x@y.zz', subject: 's', body: 'b', status: 'sent' } }); t('the sent-mail table cannot be written directly', /^(401|403) /.test(r), r);
  r = await call(null, { table: 'admin_email_templates', write: { key: 'evil', name: 'x', subject: 's', body: 'b' } }); t('ready-written messages cannot be changed directly', /^(401|403) /.test(r), r);
  r = await call(null, { table: 'admin_emails?select=id', anon: true }); t('visitors cannot read sent emails', /^(401|403) /.test(r) || r === '200 []', r);
  r = await call({ ...good, sample: true }); t('a real sample reaches the mail service (team inbox)', /^200 .*sample/.test(r), r);
  // languages: a real French sample; a Spanish member gets Spanish without the page asking; the record keeps the language
  r = await call({ ...good, subject: 'Ta question à TalkAmigo', message: 'Merci de nous avoir écrit. Voici la réponse à ta question.', lang: 'fr', sample: true }); t('a real French sample reaches the mail service', /^200 .*sample.*"lang":"fr"/.test(r), r);
  q(`update auth.users set raw_user_meta_data = '{"lang":"es"}' where id = '${U}'`);
  r = await call({ ...good, subject: 'Tu pregunta a TalkAmigo', message: 'Gracias por escribirnos. Aquí tienes la respuesta a tu pregunta.' }); t("the member's own language is used when none is given", /^200 .*"lang":"es"/.test(r), r);
  t('the record keeps the language', q(`select lang from admin_emails where to_user='${U}' order by at desc limit 1`)[0].lang === 'es');
  r = await call({ ...good, lang: 'xx' }); t('an unknown language falls back to the member’s', /^200 .*"lang":"es"/.test(r), r);
  q(`update auth.users set raw_user_meta_data = '{}' where id = '${U}'`);

  q(`update staff set role_key='analyst' where email='${email}';`);
  r = await call(good); t('a role without the permission is refused', /^403 .*team_only/.test(r), r);
  q(`update staff set role_key='support' where email='${email}';`);
  q(`insert into admin_emails (sent_by, to_email, subject, body, status) select '${A}', 'filler@admintest.invalid', 'filler', 'filler', 'test' from generate_series(1, 30);`);
  r = await call(good); t('hourly limit holds', /^429 .*too_many_emails/.test(r), r);
  q(`delete from admin_emails where sent_by='${A}' and subject='filler';`);
  q(`update auth.mfa_amr_claims set created_at = now() - interval '1 hour', updated_at = now() - interval '1 hour' where authentication_method = 'totp' and session_id in (select id from auth.sessions where user_id='${A}');`);
  r = await call(good, { refresh: true }); t('an hour-old authenticator code is refused', /^403 .*fresh_code_needed/.test(r), r);
  t('refused calls sent nothing', q(`select count(*) as n from admin_emails where to_user='${U}' and status <> 'test'`)[0].n === 0 && q(`select count(*) as n from admin_emails where to_user='${U}'`)[0].n === 5);
  t('no errors in the browser', errors.length === 0, errors.join(' | '));
} catch (e) { t('live run', false, e.message); }
finally { await browser.close(); clean(); if (server) try { process.kill(-server.pid); } catch {} }
console.log(`${ok} / ${ok + bad} passed`); process.exit(bad ? 1 : 0);
