// Live check of two-step sign-in with the real network and the real dev backend (a temporary test person, removed at the end).
// Run: npm run build && node tests/live4.mjs [https://address]
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const REF = 'geocnrdnmcvadmbfnuyn';
let URL_ = process.argv[2], server;
if (!URL_) { server = spawn('npx', ['vite', 'preview', '--port', '4320', '--strictPort'], { stdio: 'ignore', detached: true }); URL_ = 'http://localhost:4320'; await new Promise((r) => setTimeout(r, 2500)); }
const A = 'aaaaaaa6-0000-4000-8000-000000000001', email = 'live4-finance@admintest.invalid';
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
  `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
const clean = () => q(`delete from staff where email='${email}'; delete from auth.users where id='${A}'; delete from admin_audit_log where actor='${A}' or target='${email}';`);
function plant() {   // a fresh one-time email code in the database
  const code = String(100000 + Math.floor(Math.random() * 899999)), h = createHash('sha224').update(email + code).digest('hex');
  q(`delete from auth.one_time_tokens where user_id='${A}'; update auth.users set recovery_token='${h}', recovery_sent_at=now() where id='${A}';
     insert into auth.one_time_tokens (id,user_id,token_type,token_hash,relates_to,created_at,updated_at) values (gen_random_uuid(),'${A}','recovery_token','${h}','${email}',now(),now());`);
  return code;
}
function totp(secret, at = Date.now()) {   // the same sum an authenticator app does
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
  for (const c of secret.replace(/=+$/, '')) bits += abc.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const mac = createHmac('sha1', key).update(msg).digest(), o = mac[19] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
clean();
q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, recovery_token, raw_app_meta_data, raw_user_meta_data, confirmation_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
   values ('${A}','authenticated','authenticated','${email}',now(),now(),now(),'00000000-0000-0000-0000-000000000000','','{"provider":"email","providers":["email"]}','{}','','','','','','','');
   insert into staff (email, role_key) values ('${email}','finance');`);
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined });
try {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } })).newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('response', async (r) => { if (r.url().includes('/factors') && r.status() >= 400) console.log('MFA', r.status(), (await r.text()).slice(0, 200)); });
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const emailStep = async () => { const code = plant(); await page.goto(URL_); await page.fill('#email', email); await page.click('text=Email me a sign-in code'); await page.fill('#code', code); await page.click('button:has-text("Sign in")'); };
  const call = (fn) => page.evaluate(async (fn) => { const tok = JSON.parse(Object.values(sessionStorage)[0]).access_token;
    return fetch('https://geocnrdnmcvadmbfnuyn.supabase.co/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER', authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: '{}' }).then((r) => r.status); }, fn);
  const pay = () => page.evaluate(async () => { const tok = JSON.parse(Object.values(sessionStorage)[0]).access_token;
    return fetch('https://geocnrdnmcvadmbfnuyn.supabase.co/functions/v1/payouts', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: '{"action":"balance"}' }).then((r) => r.status); });

  await emailStep(); await page.waitForSelector('h1:has-text("Set up two-step sign-in")', { timeout: 20000 });
  t('first sign-in: the email code alone does not get in, set-up is compulsory', !(await page.$('nav a')));
  t('server refuses everything until it is set up', (await call('admin_money_overview')) >= 400 && (await call('admin_users')) >= 400 && (await pay()) === 403);
  await page.waitForSelector('text=Add to my code app'); await page.click('summary');
  t('one-tap link for the phone\'s own code app', (await page.getAttribute('a:has-text("Add to my code app")', 'href')).startsWith('otpauth://totp/'));
  const secret = (await page.textContent('ol.steps code')).trim();
  // this test machine's internet address changes between requests, which the sign-in system refuses on purpose: keep trying
  const until = async (fill, click, done, tries = 8) => { for (let i = 0; i < tries; i++) { await fill(); await page.click(click); if (await page.waitForSelector(done, { timeout: 9000 }).then(() => true).catch(() => false)) return true; } return false; };
  t('a wrong app code is refused', await until(() => page.fill('#first', '000000'), 'text=Turn on two-step sign-in', 'text=That code is not right'));
  t('right code turns it on and lets them in', await until(() => page.fill('#first', totp(secret)), 'text=Turn on two-step sign-in', 'nav a'));
  t('set up with a real authenticator code', q(`select count(*) as n from auth.mfa_factors where user_id='${A}' and status='verified'`)[0].n == 1);
  t('this session passed the second step and works', (await call('admin_money_overview')) === 200);
  await page.click('nav >> text=My security'); await page.waitForSelector('text=Compulsory for everyone');
  t('two-step cannot be turned off in the site', !(await page.$('text=Turn off two-step sign-in')));

  await page.click('text=Sign out'); await page.waitForSelector('text=Team sign-in'); await emailStep();
  await page.waitForSelector('h1:has-text("Second step")', { timeout: 20000 });
  t('next sign-in asks for the app code', true);
  t('server refuses money data before the second step', (await call('admin_money_overview')) >= 400, await call('admin_money_overview'));
  t('server refuses the user list before the second step', (await call('admin_users')) >= 400);
  t('payouts function refuses before the second step', (await pay()) === 403, await pay());
  const sneaky = await page.evaluate(async () => { const tok = JSON.parse(Object.values(sessionStorage)[0]).access_token, h = { apikey: 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER', authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, base = 'https://geocnrdnmcvadmbfnuyn.supabase.co/auth/v1/factors';
    const list = await fetch('https://geocnrdnmcvadmbfnuyn.supabase.co/auth/v1/user', { headers: h }).then((r) => r.json());
    const add = await fetch(base, { method: 'POST', headers: h, body: JSON.stringify({ factor_type: 'totp', friendly_name: 'attacker', issuer: 'x' }) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
    const del = await fetch(base + '/' + list.factors?.[0]?.id, { method: 'DELETE', headers: h }).then((r) => r.status);
    return { add: add.s, addedId: add.j.id || null, del }; });
  t('with only the email code, the existing authenticator cannot be removed', sneaky.del >= 400 && q(`select count(*) as n from auth.mfa_factors where user_id='${A}' and status='verified'`)[0].n == 1, JSON.stringify(sneaky));
  t('with only the email code, no second authenticator can be made usable', q(`select count(*) as n from auth.mfa_factors where user_id='${A}' and status='verified'`)[0].n == 1 && (await call('admin_money_overview')) >= 400, JSON.stringify(sneaky));
  console.log('NOTE add-factor at first level:', JSON.stringify(sneaky));
  t('wrong app code does not get in', (await until(() => page.fill('#app', '123456'), 'button:has-text("Continue")', 'text=That code is not right')) && !(await page.$('nav a')));
  await page.waitForTimeout(Math.max(0, 30000 - (Date.now() % 30000)) + 500);   // an app code works once: wait for the next one
  t('right app code gets in', await until(() => page.fill('#app', totp(secret)), 'button:has-text("Continue")', 'nav a'));
  t('right app code gets in, money data works', (await call('admin_money_overview')) === 200);
  t('payouts function works after the second step', (await pay()) === 200, await pay());
  t('no errors in the browser', errors.length === 0, errors.join(' | '));
} catch (e) { t('live run', false, e.message); console.log('SCREEN:', (await browser.contexts()[0].pages()[0].textContent('main').catch(() => '')).slice(0, 500)); }
finally { await browser.close(); clean(); if (server) try { process.kill(-server.pid); } catch {} }
console.log(`${ok} / ${ok + bad} passed`); process.exit(bad ? 1 : 0);
