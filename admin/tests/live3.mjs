// Live check of Catalogue, Reports and Website pages with the real network and the real dev backend (test data only, removed at the end).
// Run: npm run build && node tests/live3.mjs [https://address]     SHOTS=/folder for screenshots
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { factorSql, secondStep, typeCode } from './twostep.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const REF = 'geocnrdnmcvadmbfnuyn', SHOTS = process.env.SHOTS;
let URL_ = process.argv[2], server;
if (!URL_) { server = spawn('npx', ['vite', 'preview', '--port', '4319', '--strictPort'], { stdio: 'ignore', detached: true }); URL_ = 'http://localhost:4319'; await new Promise((r) => setTimeout(r, 2500)); }
const A = 'aaaaaaa5-0000-4000-8000-000000000001', U = 'aaaaaaa5-0000-4000-8000-000000000002', V = 'aaaaaaa5-0000-4000-8000-000000000003', email = 'live3-admin@admintest.invalid', IDS = `('${A}','${U}','${V}')`;
const code = String(100000 + Math.floor(Math.random() * 899999)), h = createHash('sha224').update(email + code).digest('hex');
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
  `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
const clean = () => q(`delete from staff where email='${email}'; delete from reports where reporter_id in ${IDS} or target_user in ${IDS}; delete from site_content where slug like 'zz-live-%';
  delete from site_enquiries where email='live3@admintest.invalid'; delete from gifts where key like 'zz_live%';
  delete from profile_private where id in ${IDS}; delete from profiles where id in ${IDS}; delete from auth.users where id in ${IDS};
  delete from admin_audit_log where actor in ${IDS} or target like 'zz_live%' or target='${email}';`);
const c0 = clean(); if (c0.message) { console.log('clean failed:', c0.message); process.exit(1); }
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
clean();
const blank = `'{"provider":"email","providers":["email"]}','{}','','','','','','',''`, cols = 'id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id, recovery_token, recovery_sent_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token';
q(`insert into auth.users (${cols}) values ('${A}','authenticated','authenticated','${email}',now(),now(),now(),'00000000-0000-0000-0000-000000000000','${h}',now(),${blank}),
   ('${U}','authenticated','authenticated','live3-u@admintest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000','',null,${blank}),
   ('${V}','authenticated','authenticated','live3-v@admintest.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000','',null,${blank});
   insert into auth.one_time_tokens (id,user_id,token_type,token_hash,relates_to,created_at,updated_at) values (gen_random_uuid(),'${A}','recovery_token','${h}','${email}',now(),now());
   insert into staff (email, role_key) values ('${email}','admin');`);
q(factorSql(A));
const as = (id, sql) => q(`set local role authenticated; set local request.jwt.claims = '{"sub":"${id}","role":"authenticated"}'; ${sql}`);
as(U, `select complete_signup('live3_u','Live Reporter','1992-05-05','FR',null,true,'woman');`); as(V, `select complete_signup('live3_v','Live Reported','1992-05-05','FR',null,true,'man');`);
as(U, `select report_create('profile','${V}','danger','Live test report','${V}');`);
q(`set local role anon; select site_enquiry_send('Live Visitor','live3@admintest.invalid','Live test enquiry about Plus');`);
const settingsBefore = JSON.stringify(q('select data from site_settings')[0].data);
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined });
try {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } })).newPage(); const errors = [];
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }); };
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto(URL_); await page.fill('#email', email); await page.click('text=Email me a sign-in code');
  await page.fill('#code', code); await page.click('button:has-text("Sign in")'); await secondStep(page); await page.waitForSelector('nav a', { timeout: 20000 });

  await page.click('nav >> text=Plans, gifts'); await page.waitForSelector('td:has-text("Rocket")');
  t('gifts list shows the real catalogue with Diamonds', (await page.textContent('tr:has-text("Rocket")')).includes('250 Diamonds'));
  await page.click('text=Add a gift'); const f = page.locator('form.card');
  await f.locator('input').nth(0).fill('zz_live_gift'); await f.locator('input').nth(1).fill('Live gift'); await f.locator('input').nth(3).fill('42'); await f.locator('button.primary').click();
  await page.waitForTimeout(600);
  t('a price that is not a multiple of 4 cannot be saved', q(`select count(*) as n from gifts where key='zz_live_gift'`)[0].n == 0);
  await f.locator('input').nth(3).fill('44'); await f.locator('button.primary').click(); await page.waitForSelector('td:has-text("Live gift")');
  t('new gift saved to the shared list', q(`select coins from gifts where key='zz_live_gift'`)[0].coins === 44); await shot('catalogue-gifts');
  await page.click('[role=tab]:has-text("Coin packs")'); await page.waitForSelector('text=coins_6500');
  await page.click('[role=tab]:has-text("Plans")'); await page.waitForSelector('text=plus_monthly'); t('coin packs and plans load', true); await shot('catalogue-plans');

  await page.click('nav >> text=Reports'); await page.waitForSelector('td:has-text("Live Reported")');
  t('report is in the queue, marked urgent', (await page.textContent('tbody tr')).includes('Urgent')); await shot('reports');
  await page.click('tbody tr:has-text("Live Reported") >> text=Action taken'); await page.fill('#why', 'Live test: warned the user'); await page.click('.dialog button.primary');
  await page.waitForSelector('text=Decision saved');
  t('decision saved on the server', q(`select status from reports where target_user='${V}'`)[0].status === 'actioned');

  await page.click('nav >> text=Website'); await page.click('text=New page or post');
  await page.fill('input[placeholder^="home"]', 'zz-live-page'); await page.locator('label:has-text("Title") input').first().fill('Live test page');
  await page.click('text=+ Big heading'); await page.locator('label:has-text("Heading") input').first().fill('Speak. Connect. Belong.');
  await page.click('text=+ Plans and prices'); await page.click('text=Save draft'); await page.waitForSelector('text=Draft saved');
  t('draft is not public', !JSON.stringify(q(`select site_public('page','zz-live-page') as s`)).includes('Live test page'));
  await page.click('button:has-text("Preview")'); await page.waitForSelector('.preview h1:has-text("Speak. Connect. Belong.")');
  await page.waitForSelector('.preview >> text=Infinity', { timeout: 8000 }).catch(() => {});
  t('preview shows the sections and the shared plans', (await page.textContent('.preview')).includes('Infinity')); await shot('website-preview');
  await page.click('text=Back to editing'); await page.click('text=Publish now'); await page.click('.dialog button.primary'); await page.waitForSelector('text=Published. This is now the live version');
  t('published page is served to visitors', JSON.stringify(q(`set local role anon; select site_public('page','zz-live-page') as s`)).includes('Belong'));
  t('version history shows v1', (await page.textContent('main')).includes('v1 (live)')); await shot('website-editor');
  await page.click('text=All content'); await page.waitForSelector('td:has-text("Live test page")');
  t('content list shows it live', (await page.textContent('tr:has-text("Live test page")')).includes('Live · v1'));
  await page.click('[role=tab]:has-text("Site settings")'); await page.waitForSelector('text=Maintenance mode'); await shot('website-settings');
  await page.locator('label:has-text("Tagline") input').fill('Live test tagline'); await page.click('text=Save site settings'); await page.click('.dialog button.primary'); await page.waitForSelector('text=Saved and live');
  t('site settings saved and served', q(`select site_public()->'settings'->'brand'->>'tagline' as t`)[0].t === 'Live test tagline');
  await page.click('[role=tab]:has-text("Pictures")'); await page.waitForSelector('text=Add a picture');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('input[type=file]', { name: 'zz-live.png', mimeType: 'image/png', buffer: png }); await page.waitForSelector('figure', { timeout: 20000 });
  const src = await page.getAttribute('figure img', 'src'); const res = await page.request.get(src);
  t('picture uploaded and publicly reachable', res.status() === 200, src + ' ' + res.status()); await shot('website-media');
  await page.click('figure >> text=Remove'); await page.click('.dialog button.danger'); await page.waitForSelector('text=Picture removed');
  await page.click('[role=tab]:has-text("Enquiries")'); await page.waitForSelector('td:has-text("Live Visitor")');
  await page.click('tr:has-text("Live Visitor") >> text=Mark answered'); await page.waitForFunction(() => !document.querySelector('tbody')?.textContent.includes('Live Visitor'));
  t('enquiry marked answered', q(`select status from site_enquiries where email='live3@admintest.invalid'`)[0].status === 'answered');
  t('no errors in the browser', errors.filter((e) => !/40[0-9]|Failed to load resource/.test(e)).length === 0, errors.join(' | '));
} catch (e) { t('live run', false, e.message); if (SHOTS) await browser.contexts()[0].pages()[0].screenshot({ path: SHOTS + '/fail.png', fullPage: true }).catch(() => {}); }
finally { await browser.close(); q(`update site_settings set data='${settingsBefore.replace(/'/g, "''")}'::jsonb;`); clean(); if (server) try { process.kill(-server.pid); } catch {} }
console.log(`${ok} / ${ok + bad} passed`); process.exit(bad ? 1 : 0);
