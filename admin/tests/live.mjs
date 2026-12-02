// Smoke test of a DEPLOYED admin site with the real network: a temporary test person signs in with a real one-time code
// (planted in the dev database), sees their sections, signs out. Run: node tests/live.mjs [https://address]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { factorSql, secondStep } from './twostep.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.argv[2] ?? 'https://talkamigo-admin.expo.app', REF = 'geocnrdnmcvadmbfnuyn';
const uid = 'aaaaaaa1-0000-4000-8000-0000000000f1', email = 'live-check@admintest.invalid', code = String(100000 + Math.floor(Math.random() * 899999));
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
  `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
const clean = () => q(`delete from staff where email='${email}'; delete from auth.users where id='${uid}'; delete from admin_audit_log where actor='${uid}' or target='${email}';`);
const h = createHash('sha224').update(email + code).digest('hex');
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
clean();
q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, recovery_token, recovery_sent_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
   values ('${uid}','authenticated','authenticated','${email}',now(),now(),now(),'00000000-0000-0000-0000-000000000000','${h}',now(),'{"provider":"email","providers":["email"]}','{}','','','','','','','');
   insert into auth.one_time_tokens (id,user_id,token_type,token_hash,relates_to,created_at,updated_at) values (gen_random_uuid(),'${uid}','recovery_token','${h}','${email}',now(),now());
   insert into staff (email, role_key) values ('${email}','analyst');`);
q(factorSql(uid));
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
try {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // the code is already in the database, so skip the "email me a code" request (it would send a real email and replace the code)
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto(URL_); await page.waitForSelector('text=Team sign-in');
  t('live site loads the sign-in page', true);
  await page.fill('#email', email); await page.click('text=Email me a sign-in code');
  await page.fill('#code', code); await page.click('button:has-text("Sign in")'); await secondStep(page);
  await page.waitForSelector('.tile .num', { timeout: 20000 });
  await page.waitForFunction(() => ![...document.querySelectorAll('.num')].some((n) => n.textContent === '…'));
  t('real sign-in on the live site reaches the overview', /^\d+$/.test(await page.textContent('.num')));
  t('analyst sees only the overview and analytics', (await page.$$eval('nav a', (a) => a.map((x) => x.textContent))).join() === 'Overview,Analytics,My security');
  await page.click('nav >> text=Analytics'); await page.waitForSelector('text=Sign-up, step by step');
  t('analytics shows the sign-up steps', (await page.textContent('main')).includes('Finished sign-up'));
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/analytics.png', fullPage: true });
  await page.click('nav >> text=Overview');
  const refused = await page.evaluate(async () => {
    const tok = JSON.parse(Object.values(sessionStorage)[0]).access_token, key = 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER';
    const call = (fn) => fetch('https://geocnrdnmcvadmbfnuyn.supabase.co/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: key, authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: '{}' }).then((r) => r.status);
    return [await call('admin_users'), await call('admin_staff_list'), await call('admin_audit'), await call('need_perm'), await call('admin_money_overview'), await call('admin_reports'), await call('admin_site_list'), await call('uid_has_perm'), await call('site_publish_due')];
  });
  t('real server refuses what the role may not do', refused.every((s) => s >= 400), refused);
  await page.click('text=Sign out'); await page.waitForSelector('text=Team sign-in');
  t('sign out works', true);
  t('no errors in the browser', errors.filter((e) => !/40[0-9]|Failed to load resource/.test(e)).length === 0, errors.join(' | '));
} catch (e) { t('live run', false, e.message); }
finally { await browser.close(); clean(); }
console.log(`${ok} / ${ok + bad} passed`); process.exit(bad ? 1 : 0);
