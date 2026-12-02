// Live check of the Money and Users pages with the real network and the real dev backend (test people only, removed at the end).
// Run: npm run build && node tests/live2.mjs [https://address]   (no address = serves ./dist locally)   SHOTS=/folder for screenshots
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const REF = 'geocnrdnmcvadmbfnuyn', SHOTS = process.env.SHOTS;
let URL_ = process.argv[2], server;
if (!URL_) { server = spawn('npx', ['vite', 'preview', '--port', '4318', '--strictPort'], { stdio: 'ignore', detached: true }); URL_ = 'http://localhost:4318'; await new Promise((r) => setTimeout(r, 2500)); }
const A = 'aaaaaaa3-0000-4000-8000-000000000001', U = 'aaaaaaa3-0000-4000-8000-000000000002', email = 'live2-admin@admintest.invalid', IDS = `('${A}','${U}')`;
const code = String(100000 + Math.floor(Math.random() * 899999)), h = createHash('sha224').update(email + code).digest('hex');
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
  `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
const clean = () => q(`delete from staff where email='${email}'; delete from currency_transactions where user_id in ${IDS}; delete from cash_outs where user_id in ${IDS}; delete from payout_accounts where user_id in ${IDS};
  delete from user_suspensions where user_id in ${IDS}; delete from profile_private where id in ${IDS}; delete from profiles where id in ${IDS}; delete from auth.users where id in ${IDS};
  delete from admin_audit_log where actor in ${IDS} or target in ('${A}','${U}','${email}') or target in (select id::text from cash_outs where user_id in ${IDS});`);
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
clean();
const blank = `'{"provider":"email","providers":["email"]}','{}','','','','','','',''`;
q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, recovery_token, recovery_sent_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token) values
   ('${A}','authenticated','authenticated','${email}',now(),now(),now(),'00000000-0000-0000-0000-000000000000','${h}',now(),${blank}),
   ('${U}','authenticated','authenticated','live2-user@admintest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000','',null,${blank});
   insert into auth.one_time_tokens (id,user_id,token_type,token_hash,relates_to,created_at,updated_at) values (gen_random_uuid(),'${A}','recovery_token','${h}','${email}',now(),now());
   insert into staff (email, role_key) values ('${email}','admin');`);
q(`set local role authenticated; set local request.jwt.claims = '{"sub":"${U}","role":"authenticated"}'; select complete_signup('live2_user','Live Two','1992-05-05','FR',null,true,'woman');`);
q(`update profiles set signup_done=true where id='${U}';
   insert into payout_accounts (user_id, stripe_account_id, country, payouts_enabled, details_submitted) values ('${U}','acct_test_live2','FR',true,true);
   insert into currency_transactions (user_id,currency,amount,kind,available_at,idempotency_key) values ('${U}','diamonds',1500,'gift_received',now()-interval '40 days','live2-1'), ('${U}','coins',310,'purchase',now(),'live2-2');
   select request_cashout('${U}', 1000);`);
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined });
try {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } })).newPage(); const errors = [];
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }); };
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto(URL_); await page.fill('#email', email); await page.click('text=Email me a sign-in code');
  await page.fill('#code', code); await page.click('button:has-text("Sign in")');
  await page.waitForSelector('nav a', { timeout: 20000 });
  const nav = (await page.$$eval('nav a', (a) => a.map((x) => x.textContent))).join();
  t('admin sees Money and Users, not Team', nav.includes('Money') && nav.includes('Users') && !nav.includes('Team'), nav);

  await page.click('nav >> text=Money'); await page.waitForSelector('text=Held by members');
  t('money overview shows Diamonds held', (await page.textContent('main')).includes('Diamonds held'));
  await page.waitForFunction(() => /Available to pay out|Could not read the Stripe balance/.test(document.querySelector('main').textContent), null, { timeout: 20000 });
  const mainText = await page.textContent('main');
  t('real Stripe balance is shown', mainText.includes('Available to pay out'), mainText.match(/Could not read[^.]*\.?.{0,80}/)?.[0]);
  await shot('money-overview');
  await page.click('[role=tab]:has-text("Cash-outs")'); await page.waitForSelector('text=Live Two');
  t('waiting cash-out is listed with checks', (await page.textContent('tbody')).includes('First cash-out'));
  await shot('money-cashouts');
  await page.click('tbody tr:has-text("Live Two") >> text=Decline'); await page.fill('#why', 'Live test of declining');
  await page.click('.dialog button.danger'); await page.waitForSelector('text=Declined. The Diamonds are back');
  t('declined: Diamonds back in the ledger', q(`select sum(amount) as a from currency_transactions where user_id='${U}' and currency='diamonds'`)[0].a == 1500);
  t('declined: no longer in the waiting list', !(await page.textContent('tbody')).includes('Live Two'));
  await page.click('[role=tab]:has-text("Teachers")'); await page.waitForSelector('text=Latest teacher payouts');
  await page.click('[role=tab]:has-text("Lesson sales")'); await page.waitForSelector('text=The latest 100 sales');
  t('teachers and lesson sales tabs load', true); await shot('money-sales');

  await page.click('nav >> text=Users'); await page.fill('input[type=search]', 'live2_user'); await page.waitForSelector('tbody a:has-text("Live Two")');
  await page.click('tbody a:has-text("Live Two")'); await page.waitForSelector('h2:has-text("Suspensions")');
  const d = await page.textContent('main');
  t('user page shows profile, age and money', d.includes('@live2_user') && d.includes('34') && d.includes('310') && d.includes('cashout return'), d.slice(0, 300));
  t('birthday is never shown', !d.includes('1992'));
  await page.click('text=Suspend account'); await page.fill('#why', 'Live test of suspending'); await page.click('.dialog button.danger');
  await page.waitForSelector('text=Lift suspension');
  t('suspended: sign-in blocked on the server', q(`select banned_until > now() as b from auth.users where id='${U}'`)[0].b === true);
  await shot('user-suspended');
  await page.click('text=Lift suspension'); await page.fill('#why', 'Live test finished'); await page.click('.dialog button.primary');
  await page.waitForSelector('text=Suspend account');
  t('lifted: sign-in allowed again', q(`select banned_until as b from auth.users where id='${U}'`)[0].b === null);
  await page.click('text=Change plan'); await page.selectOption('#plan', 'plus'); await page.fill('#why', 'Live test of plans'); await page.click('.dialog button.primary');
  await page.waitForSelector('dd:has-text("Plus")');
  t('plan change saved and shown in the history', (await page.textContent('main')).includes('Live test of plans'));
  await page.click('text=Sign out'); await page.waitForSelector('text=Team sign-in');
  t('no errors in the browser', errors.filter((e) => !/40[0-9]|Failed to load resource/.test(e)).length === 0, errors.join(' | '));
} catch (e) { t('live run', false, e.message); }
finally { await browser.close(); clean(); if (server) try { process.kill(-server.pid); } catch {} }
console.log(`${ok} / ${ok + bad} passed`); process.exit(bad ? 1 : 0);
