// End-to-end test of the admin website in a real browser (Chromium), against the REAL dev database.
// This container can't reach the project's public address, so the browser's calls are carried to the database through the
// Supabase Management API instead, acting as the signed-in test person (same roles and permission checks as the real thing).
// Only the email-code step is simulated (code 123456). Test people are created first and removed at the end.
// Run: npm run build && npm test        Screenshots: SHOTS=/some/folder npm test
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');   // the machine's own Playwright (not a project dependency)

const REF = 'geocnrdnmcvadmbfnuyn', PORT = 4317, BASE = `http://localhost:${PORT}`;
const P = { owner: ['aaaaaaa1-0000-4000-8000-0000000000e1', 'e2e-owner@admintest.invalid'], finance: ['aaaaaaa1-0000-4000-8000-0000000000e2', 'e2e-finance@admintest.invalid'],
            outsider: ['aaaaaaa1-0000-4000-8000-0000000000e3', 'e2e-outsider@admintest.invalid'] };
const IDS = Object.values(P).map(([id]) => `'${id}'`).join(',');

function q(sql) {
  for (let i = 0; ; i++) {   // the management interface limits how fast we may ask: wait and try again
    const out = execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json',
      `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' });
    if (out.includes('ThrottlerException') && i < 5) { execFileSync('sleep', ['15']); continue; }
    try { return JSON.parse(out); } catch { return { message: out }; }
  }
}
// as a fully signed-in session: second step passed, authenticator code just typed (the real two-step flow is tested in live4)
const asUser = (uid, sql) => { const now = Math.floor(Date.now() / 1000);
  return q(`set local role authenticated; set local request.jwt.claims = '{"sub":"${uid}","role":"authenticated","aal":"aal2","amr":[{"method":"totp","timestamp":${now}}]}'; ${sql}`); };
const lit = (k, v) => v === null || v === undefined ? 'null' : k === 'p_value' || typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
  : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v);
function clean() {
  q(`delete from staff where email like 'e2e-%@admintest.invalid'; delete from profiles where id in (${IDS}); delete from auth.users where id in (${IDS});
     delete from admin_audit_log where actor in (${IDS}) or target like 'e2e-%@admintest.invalid';`);
}

let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : '-> ' + String(extra).slice(0, 300)); };

async function carry(route, uidOf) {   // the browser's backend calls → the real database
  const req = route.request(), url = new URL(req.url()), json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  const body = req.postData() ? JSON.parse(req.postData()) : {};
  if (url.pathname === '/auth/v1/otp') return json(200, {});
  if (url.pathname === '/auth/v1/verify') {
    const who = Object.values(P).find(([, e]) => e === body.email);
    if (!who || body.token !== '123456') return json(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
    const exp = Math.floor(Date.now() / 1000) + 3600, b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    return json(200, { access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: who[0], exp, role: 'authenticated' })}.sig`, token_type: 'bearer', expires_in: 3600, expires_at: exp,
      refresh_token: 'r', user: { id: who[0], email: who[1], aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } });
  }
  if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
  const uid = uidOf(req); let res;
  if (url.pathname.startsWith('/rest/v1/rpc/')) {
    const fn = url.pathname.split('/').pop();
    res = asUser(uid, `select ${fn}(${Object.entries(body).map(([k, v]) => `${k} => ${lit(k, v)}`).join(', ')}) as r;`);
    if (Array.isArray(res)) return json(200, res[0].r);
  } else if (url.pathname === '/rest/v1/app_config') {
    res = asUser(uid, 'select key, value, updated_at from app_config order by key;');
    if (Array.isArray(res)) return json(200, res);
  }
  return json(400, { message: res?.message ?? 'unhandled ' + url.pathname });
}

async function person(browser, who, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const uidOf = (req) => { try { return JSON.parse(Buffer.from(req.headers().authorization.split(' ')[1].split('.')[1], 'base64url')).sub; } catch { return null; } };
  await page.route('https://*.supabase.co/**', (r) => carry(r, uidOf));
  await page.goto(BASE);
  const signIn = async (code = '123456') => {
    await page.fill('#email', P[who][1].toUpperCase()); await page.click('text=Email me a sign-in code');
    await page.fill('#code', code); await page.click('button:has-text("Sign in")');
  };
  return { page, errors, signIn, ctx };
}
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };

clean();
q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values ${Object.values(P).map(([id, e]) =>
  `('${id}','authenticated','authenticated','${e}',now(),now(),now(),'00000000-0000-0000-0000-000000000000')`).join(',')};
  insert into staff (email, role_key) values ('${P.owner[1]}','owner');`);
const before = q("select value from app_config where key='cashouts_per_month'")[0].value;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch();
try {
  // 1. someone who is not on the team
  const out = await person(browser, 'outsider');
  t('sign-in page shows, nothing else', await out.page.isVisible('text=Team sign-in') && !(await out.page.isVisible('nav')));
  await out.signIn();
  await out.page.waitForSelector('text=Not authorised');
  t('outsider: not authorised, no menu, no data', !(await out.page.isVisible('nav')) && (await out.page.textContent('body')).includes(P.outsider[1]));
  await out.ctx.close();

  // 2. the owner
  const o = await person(browser, 'owner');
  await o.signIn('000000');
  await o.page.waitForSelector('text=That code is wrong');
  t('wrong code refused with a clear message', true);
  await o.page.fill('#code', '123456'); await o.page.click('button:has-text("Sign in")');
  await o.page.waitForSelector('.tile .num');
  await o.page.waitForFunction(() => ![...document.querySelectorAll('.num')].some((n) => n.textContent === '…'));
  const nav = await o.page.$$eval('nav a', (a) => a.map((x) => x.textContent));
  t('owner sees every section', nav.join() === 'Overview,Users,Reports,Money,Plans, gifts & coins,Analytics,Website,App settings,Team & roles,Audit log,My security', nav);
  const nums = await o.page.$$eval('.num', (n) => n.map((x) => x.textContent));
  t('overview shows real numbers', nums.length >= 7 && nums.every((n) => /^\d+$/.test(n)), nums);
  t('sign-in written to the audit log', q(`select count(*) as n from admin_audit_log where action='admin.sign_in' and target='${P.owner[1]}'`)[0].n === 1);
  await shot(o.page, '1-overview');

  await o.page.click('nav >> text=Users'); await o.page.waitForSelector('tbody tr');
  await o.page.fill('input[type=search]', 'e2e-finance'); await o.page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1 && document.body.textContent.includes('e2e-finance@'));
  t('user search works', (await o.page.textContent('tbody')).includes('Sign-up not finished'));
  await o.page.fill('input[type=search]', 'zzzz-nobody'); await o.page.waitForSelector('text=Nobody matches that search.');
  t('empty search explains itself', true);

  await o.page.click('nav >> text=App settings'); await o.page.waitForSelector('text=Cash-outs allowed per month');
  const row = o.page.locator('.setting', { hasText: 'Cash-outs allowed per month' });
  await row.locator('button:has-text("Change")').click();
  await row.locator('textarea').fill('three'); await row.locator('text=Review change').click();
  t('nonsense value refused', await row.locator('text=This is not valid').isVisible());
  await row.locator('textarea').fill('"3"'); await row.locator('text=Review change').click();
  t('wrong kind of value refused', await row.locator('text=must be the same kind').isVisible());
  await row.locator('textarea').fill(String(before + 1)); await row.locator('text=Review change').click();
  await o.page.waitForSelector('.dialog'); t('change needs a confirmation showing before and after', (await o.page.textContent('.dialog')).includes(`From ${before}`));
  await o.page.click('.dialog >> text=Yes, change it'); await o.page.waitForSelector('.notice.ok');
  t('setting saved on the server', q("select value from app_config where key='cashouts_per_month'")[0].value === before + 1);
  await shot(o.page, '2-settings');

  await o.page.click('nav >> text=Team & roles'); await o.page.waitForSelector('tbody tr');
  t('own row cannot be changed', (await o.page.locator('tbody tr', { hasText: P.owner[1] }).locator('select, button').count()) === 0);
  await o.page.fill('#newemail', P.finance[1]); await o.page.selectOption('#newrole', 'finance'); await o.page.click('form button.primary');
  await o.page.click('.dialog >> text=Yes, save'); await o.page.waitForSelector(`tbody tr:has-text("${P.finance[1]}")`);
  t('owner adds a team member', (await o.page.textContent(`tbody tr:has-text("${P.finance[1]}")`)).includes('Has not signed in yet'));
  await shot(o.page, '3-team');

  await o.page.click('nav >> text=Audit log'); await o.page.waitForSelector('tbody code');
  const log = await o.page.textContent('tbody');
  t('audit log shows who changed what', log.includes('app_config.update') && log.includes('staff.added') && log.includes(P.owner[1]));
  await o.page.selectOption('select[aria-label=Show]', 'staff.'); await o.page.waitForFunction(() => !document.querySelector('tbody').textContent.includes('app_config'));
  t('audit filter works', true);
  await shot(o.page, '4-audit');
  // waiting list: a sign-up made while the tab is open appears by itself, and the Refresh button works
  await o.page.click('nav >> text=Website'); await o.page.click('text=Waiting list'); await o.page.waitForSelector('text=refreshes by itself');
  q("insert into site_waitlist (email, consent_at, locale) values ('e2e-auto@waittest.invalid', now(), 'en');");
  t('waiting list: not shown before a refresh', !(await o.page.textContent('.tablewrap')).includes('e2e-auto@'));
  await o.page.waitForSelector('td:has-text("e2e-auto@waittest.invalid")', { timeout: 45000 });
  t('waiting list: a new sign-up appears by itself', true);
  q("insert into site_waitlist (email, consent_at, locale) values ('e2e-btn@waittest.invalid', now(), 'en');");
  await o.page.click('button:has-text("Refresh")'); await o.page.waitForSelector('td:has-text("e2e-btn@waittest.invalid")', { timeout: 15000 });
  t('waiting list: Refresh button loads new sign-ups', true);
  // teacher interest and visitor numbers (both from the public website)
  q("insert into site_teacher_interest (name, email, teaches, note) values ('E2E Teacher', 'e2e-teach@waittest.invalid', 'Spanish', 'hello from the test');");
  await o.page.click('[role=tab]:has-text("Teacher interest")'); await o.page.waitForSelector('td:has-text("e2e-teach@waittest.invalid")');
  await o.page.selectOption('select[aria-label="Status for E2E Teacher"]', 'contacted');
  await o.page.waitForFunction(() => document.querySelector('select[aria-label="Status for E2E Teacher"]')?.value === 'contacted');
  t('teacher interest: listed, status saved on the server', q("select status from site_teacher_interest where email='e2e-teach@waittest.invalid'")[0].status === 'contacted');
  q("insert into site_visits (path, locale, ref, device, views, entries) values ('/zz-e2e/', 'en', 'e2e.example', 'phone', 3, 1) on conflict do nothing;");
  await o.page.click('[role=tab]:has-text("Visitors")'); await o.page.waitForSelector('text=/zz-e2e/');
  t('visitors: pages and arrival sites from the real counts', (await o.page.textContent('.page')).includes('e2e.example'));
  await o.page.click('[role=tab]:has-text("Site settings")'); await o.page.waitForSelector('text=Show membership prices');
  t('site settings: prices switch is there', true);
  t('owner pages: nothing scrolls sideways', await noSideScroll(o.page));

  // 3. finance: fewer sections, and the server refuses the rest
  const f = await person(browser, 'finance');
  await f.signIn(); await f.page.waitForSelector('.tile');
  const fnav = await f.page.$$eval('nav a', (a) => a.map((x) => x.textContent));
  t('finance sees only its sections', fnav.join() === 'Overview,Users,Money,Analytics,Audit log,My security', fnav);
  await f.page.goto(BASE + '/#/team'); await f.page.waitForSelector('text=Page not found');
  t('finance cannot open Team by typing its address', true);
  const direct = await f.page.evaluate(async () => {
    const tok = JSON.parse(Object.values(sessionStorage)[0]).access_token;
    const r = await fetch('https://geocnrdnmcvadmbfnuyn.supabase.co/rest/v1/rpc/admin_staff_save', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
      body: JSON.stringify({ p_email: 'e2e-finance@admintest.invalid', p_role: 'owner', p_active: true }) });
    return (await r.json()).message;
  });
  t('finance calling the server directly is refused', /not_allowed/.test(direct), direct);

  // 4. access removed → out at the next load
  await o.page.click('nav >> text=Team & roles'); await o.page.waitForSelector(`tbody tr:has-text("${P.finance[1]}")`);
  await o.page.locator('tbody tr', { hasText: P.finance[1] }).locator('text=Remove access').click(); await o.page.click('.dialog >> text=Yes, save');
  await o.page.waitForSelector('text=Switched off');
  await f.page.reload(); await f.page.waitForSelector('text=Not authorised');
  t('removed team member is locked out', true);

  // 5. sign out, phone width, dark mode
  await o.page.click('text=Sign out'); await o.page.waitForSelector('text=Team sign-in');
  t('sign out clears the session', await o.page.evaluate(() => Object.keys(sessionStorage).length === 0));
  await o.page.reload(); t('still signed out after reload', await o.page.isVisible('text=Team sign-in'));
  const m = await person(browser, 'owner', { viewport: { width: 390, height: 800 }, colorScheme: 'dark' });
  await m.signIn(); await m.page.waitForSelector('.tile');
  for (const s of ['Users', 'App settings', 'Team & roles', 'Audit log']) { await m.page.click('.menu-btn'); await m.page.waitForTimeout(350); await m.page.click(`nav >> text=${s}`); await m.page.waitForSelector('.page h1'); await m.page.waitForTimeout(700); }
  t('phone width: page does not scroll sideways', await noSideScroll(m.page));
  if (process.env.SHOTS) {   // pictures for reviewing the design: phone, phone menu, dark desktop, narrow sidebar
    const snap = (pg, n) => pg.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
    await m.page.click('.menu-btn'); await m.page.waitForTimeout(400); await snap(m.page, '5-phone-menu');
    await m.page.click('nav >> text=Overview'); await m.page.waitForSelector('.plot svg'); await m.page.waitForTimeout(600); await snap(m.page, '5-phone-dark');
    const d = await person(browser, 'owner', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    await d.signIn(); await d.page.waitForSelector('.plot svg'); await d.page.waitForTimeout(600); await snap(d.page, '6-desktop-dark');
    await d.page.click('nav >> text=Analytics'); await d.page.waitForSelector('.barlist'); await d.page.waitForTimeout(600); await d.page.screenshot({ path: `${process.env.SHOTS}/6-analytics-dark.png`, fullPage: true });
    await d.page.click('.fold-btn'); await d.page.click('nav a[title="Users"]'); await d.page.waitForSelector('tbody tr'); await d.page.waitForTimeout(500); await snap(d.page, '6-users-narrow-dark');
    const tb = await person(browser, 'owner', { viewport: { width: 820, height: 1100 } });
    await tb.signIn(); await tb.page.waitForSelector('.plot svg'); await tb.page.waitForTimeout(600); await snap(tb.page, '7-tablet');
  }
  t('no script errors in any session', [o, f, m].every((x) => x.errors.length === 0), [o, f, m].map((x) => x.errors).flat().join(' | '));
} catch (e) { t('test run', false, e.stack); }
finally {
  await browser.close(); try { process.kill(-server.pid); } catch {}
  q(`update app_config set value='${before}'::jsonb where key='cashouts_per_month';`);
  q("delete from admin_audit_log where action='app_config.update' and target='cashouts_per_month' and at > now() - interval '10 minutes';");
  q("delete from site_waitlist where email like 'e2e-%@waittest.invalid'; delete from site_teacher_interest where email like 'e2e-%@waittest.invalid'; delete from site_visits where path = '/zz-e2e/';");
  clean();
}
console.log(`${pass} / ${pass + fail} passed`); process.exit(fail ? 1 : 0);
