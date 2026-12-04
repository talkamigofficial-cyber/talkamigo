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

let pass = 0, fail = 0; const SENT = [];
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
  } else if (url.pathname === '/rest/v1/admin_email_templates') {
    res = asUser(uid, 'select key,name,about,subject,body,button_label,button_url,auto,texts from admin_email_templates where active order by sort;');
    if (Array.isArray(res)) return json(200, res);
  } else if (url.pathname === '/rest/v1/admin_emails') {
    res = asUser(uid, `select id,at,subject,body,status,error from admin_emails where to_user = '${(url.searchParams.get('to_user') || '').replace(/[^0-9a-f-]/g, '')}' order by at desc limit 20;`);
    if (Array.isArray(res)) return json(200, res);
  } else if (url.pathname === '/functions/v1/team-email') {   // the real server function is tested in live5; here only what the page sends
    SENT.push(body); return json(200, { ok: true, status: 'sent' });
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
  t('owner sees every section', nav.join() === 'Overview,Users,Reports,Emails,Money,Plans, gifts & coins,Analytics,Website,App settings,Team & roles,Audit log,My security', nav);
  const nums = await o.page.$$eval('.num', (n) => n.map((x) => x.textContent));
  t('overview shows real numbers', nums.length >= 7 && nums.every((n) => /^\d+$/.test(n)), nums);
  t('sign-in written to the audit log', q(`select count(*) as n from admin_audit_log where action='admin.sign_in' and target='${P.owner[1]}'`)[0].n === 1);
  await shot(o.page, '1-overview');

  await o.page.click('nav >> text=Users'); await o.page.waitForSelector('tbody tr');
  await o.page.fill('input[type=search]', 'e2e-finance'); await o.page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1 && document.body.textContent.includes('e2e-finance@'));
  t('user search works', (await o.page.textContent('tbody')).includes('Sign-up not finished'));
  await o.page.fill('input[type=search]', 'zzzz-nobody'); await o.page.waitForSelector('text=Nobody matches that search.');
  t('empty search explains itself', true);

  // writing an email to a member: ready-written text, TalkAmigo look, blanks must be filled in
  await o.page.goto(BASE + '/#/users/' + P.finance[0]); await o.page.click('button:has-text("Send an email")'); await o.page.waitForSelector('.mailcard');
  t('email starts from the right ready-written message', (await o.page.inputValue('#mail-about')) === 'finish_signup' && (await o.page.inputValue('#mail-subject')).includes('almost ready'));
  const card = () => o.page.textContent('.mailcard');
  t('preview shows the TalkAmigo look', (await card()).includes('TalkAmigo') && (await card()).includes('Open TalkAmigo') && (await card()).includes('Speak. Connect. Belong.')
    && (await o.page.$eval('.mailedge', (e) => getComputedStyle(e).backgroundColor)) === 'rgb(224, 16, 31)');
  await o.page.selectOption('#mail-about', 'warning');
  t('blanks in [brackets] block sending', await o.page.locator('button:has-text("Send email")').isDisabled() && (await o.page.locator('.mail mark').count()) === 1 && (await o.page.textContent('.mailwhy')).includes('Replace the highlighted'));
  const txt = (await o.page.inputValue('#mail-message')).replace(/\[[^\]]*\]/, 'a message you sent in a talk room');
  await o.page.fill('#mail-message', txt);
  t('preview follows what is typed', (await card()).includes('a message you sent in a talk room') && !(await o.page.locator('button:has-text("Send email")').isDisabled()));
  const solid = await o.page.evaluate(() => { const c = getComputedStyle(document.querySelector('.mailbox')); return c.backgroundColor + ' ' + c.opacity + ' ' + getComputedStyle(document.querySelector('.veil')).opacity; });
  t('email window is solid', /^rgb\(\d+, \d+, \d+\) 1 1$/.test(solid), solid);
  await shot(o.page, '2b-email'); if (process.env.SHOTS) await o.page.screenshot({ path: `${process.env.SHOTS}/2c-email-view.png` });
  await o.page.click('button:has-text("Send email")'); await o.page.waitForSelector('.notice.ok');
  t('page sends who and what, never an address', SENT.length === 1 && SENT[0].to_user === P.finance[0] && SENT[0].template === 'warning' && !JSON.stringify(SENT[0]).includes('@'), JSON.stringify(SENT));

  // languages: the email follows the member's app language (English, French, Spanish); the sender can pick another
  q(`update auth.users set raw_user_meta_data = '{"lang":"fr"}' where id = '${P.finance[0]}'`);
  await o.page.reload(); await o.page.click('button:has-text("Send an email")'); await o.page.waitForSelector('.mailcard');
  await o.page.waitForFunction(() => document.querySelector('#mail-subject').value.includes('presque'));
  t('a French member gets the French words by default', (await o.page.textContent('.langseg [aria-pressed=true]')) === 'Français' && (await card()).includes('Bonjour') && (await card()).includes('Ouvrir TalkAmigo') && (await card()).includes('L’équipe TalkAmigo') && (await o.page.textContent('.mailform')).includes('uses the app in Français'));
  await shot(o.page, '2e-email-french'); if (process.env.SHOTS) await o.page.screenshot({ path: `${process.env.SHOTS}/2e-email-french-view.png` });
  await o.page.click('.langseg >> text=Español'); await o.page.waitForFunction(() => document.querySelector('#mail-subject').value.includes('casi lista'));
  t('switching to Spanish swaps the words and the look', (await card()).includes('Hola') && (await card()).includes('Abrir TalkAmigo') && (await card()).includes('El equipo de TalkAmigo'));
  await o.page.click('button:has-text("Send email")'); await o.page.waitForSelector('.notice.ok');
  t('the page tells the server which language it wrote in', SENT.length === 2 && SENT[1].lang === 'es' && SENT[1].subject.includes('casi lista'), JSON.stringify(SENT[1]));
  q(`update auth.users set raw_user_meta_data = '{}' where id = '${P.finance[0]}'`);

  // Emails page: what was sent, the ready-written messages, and the automatic emails with their on/off switches
  await o.page.click('nav a[href="#/emails"]'); await o.page.waitForSelector('.page h1:has-text("Emails")'); await o.page.waitForSelector('tbody tr');
  await o.page.click('[role=tab]:has-text("Ready-written")'); await o.page.waitForSelector('.textcard');
  const cards = await o.page.$$eval('.textcard h2', (h) => h.map((x) => x.textContent));
  t('ready-written messages are listed by name, no codes', cards.includes('Community guidelines warning') && !cards.some((c) => /_/.test(c)) && !cards.some((c) => c.startsWith('Sent when')), cards);
  await o.page.click('.textcard:has-text("Answer a question") >> text=Edit'); await o.page.waitForSelector('#t-subject');
  const oldSubject = await o.page.inputValue('#t-subject');
  await o.page.fill('#t-subject', 'Your question to TalkAmigo (e2e)'); await o.page.waitForFunction(() => document.querySelector('.mailcard').textContent.includes('(e2e)'));
  await o.page.click('.mailbar >> text=Save'); await o.page.waitForSelector('.notice.ok');
  t('editing a message saves it on the server', q("select subject from admin_email_templates where key='reply'")[0].subject === 'Your question to TalkAmigo (e2e)');
  q(`update admin_email_templates set subject='${oldSubject.replace(/'/g, "''")}' where key='reply'`);
  t('each message shows which languages are written', (await o.page.locator('.textcard:has-text("Answer a question") .langs .pill.ok').count()) === 3);
  await o.page.click('.textcard:has-text("Answer a question") >> text=Edit'); await o.page.waitForSelector('#t-subject');
  await o.page.click('.langseg >> text=Español'); await o.page.waitForFunction(() => document.querySelector('#t-subject').value === 'Tu pregunta a TalkAmigo');
  t('the editor has a Spanish version with the Spanish look', (await o.page.textContent('.mailcard')).includes('Hola, Amira:') && (await o.page.inputValue('#t-body')).includes('Gracias por escribirnos'));
  await o.page.fill('#t-subject', 'Tu pregunta a TalkAmigo (e2e)'); await o.page.click('.mailbar >> text=Save'); await o.page.waitForSelector('.notice.ok');
  const after = q("select subject, texts->'es'->>'subject' es, texts->'fr'->>'subject' fr from admin_email_templates where key='reply'")[0];
  t('saving one language leaves the others alone', after.es === 'Tu pregunta a TalkAmigo (e2e)' && after.fr === 'Ta question à TalkAmigo' && after.subject === oldSubject, after);
  q(`update admin_email_templates set texts = jsonb_set(texts, '{es,subject}', '"Tu pregunta a TalkAmigo"') where key='reply'`);
  await o.page.click('[role=tab]:has-text("Automatic")'); await o.page.waitForSelector('.textcard:has-text("Sent when the team changes a plan")');
  t('five automatic emails, each with a switch', (await o.page.locator('.textcard .switch.on').count()) === 5);
  await o.page.click('.textcard:has-text("Sent when the team changes a plan") .switch'); await o.page.waitForSelector('.notice.ok');
  t('an automatic email can be switched off', q("select active from admin_email_templates where key='auto_plan'")[0].active === false);
  await o.page.click('.textcard:has-text("Sent when the team changes a plan") .switch'); await o.page.waitForFunction(() => document.querySelectorAll('.textcard .switch.on').length === 5);
  t('and back on', q("select active from admin_email_templates where key='auto_plan'")[0].active === true);
  await o.page.click('.textcard:has-text("Sent when an account is suspended") >> text=Edit'); await o.page.waitForSelector('.fills');
  t('automatic email shows what is filled in, with an example', (await o.page.textContent('.fills')).includes('how long the suspension lasts') && (await o.page.textContent('.mailcard')).includes('for 7 days'));
  await shot(o.page, '2d-emails-auto-edit');
  await o.page.click('.langseg >> text=Français'); await o.page.waitForFunction(() => document.querySelector('.mailcard').textContent.includes('pour 7 jours'));
  t('automatic email in French, with a French example', (await o.page.textContent('.mailcard')).includes('Motif : Insultes répétées') && (await o.page.textContent('.mailcard')).includes('Bonjour Amira,'));
  await shot(o.page, '2f-emails-auto-french'); if (process.env.SHOTS) await o.page.screenshot({ path: `${process.env.SHOTS}/2f-emails-auto-french-view.png` }); await o.page.click('.mailhead .iconbtn'); await shot(o.page, '2d-emails-auto');

  await o.page.click('nav >> text=App settings'); await o.page.waitForSelector('text=Cash-outs allowed per month');
  const row = o.page.locator('.setting', { hasText: 'Cash-outs allowed per month' });
  await row.locator('button:has-text("Change")').click();
  const box = row.locator('input[type=number]');
  await box.fill(''); await row.locator('text=Review change').click();
  t('empty value refused in plain words', await row.locator('text=Type a number').isVisible());
  await box.fill('99'); await row.locator('text=Review change').click();
  t('value out of range refused', await row.locator("text=can't be higher than 31").isVisible());
  await box.fill(String(before)); await row.locator('text=Review change').click();
  t('unchanged value is not saved', await row.locator('text=Nothing has changed').isVisible());
  const words = await o.page.textContent('.page');
  const plain = await o.page.evaluate(() => { const c = document.querySelector('.page').cloneNode(true); c.querySelectorAll('.chip').forEach((x) => x.remove()); return c.textContent; });
  t('settings show no code names or raw data', !/[a-z]+_[a-z]+|[{}\[\]]|\btrue\b|\bfalse\b/.test(plain), (plain.match(/[a-z]+_[a-z_]+|[{}\[\]]|\btrue\b|\bfalse\b/g) ?? []).slice(0, 8).join(' '));
  t('settings read as sentences', words.includes('3 hours') && words.includes('United Kingdom') && words.includes('Profile boost') && words.includes('1,000 Diamonds'), words.slice(0, 200));
  await o.page.fill('input[type=search]', 'username'); await o.page.waitForTimeout(200);
  t('settings search narrows the list', (await o.page.locator('.setting').count()) === 2, await o.page.locator('.setting').count());
  await o.page.fill('input[type=search]', '');
  await box.fill(String(before + 1)); await row.locator('text=Review change').click();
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

  await o.page.click('nav >> text=Audit log'); await o.page.waitForSelector('tbody .change');
  const log = await o.page.textContent('tbody');
  t('audit log shows who changed what', log.includes('Changed an app setting') && log.includes('Cash-outs allowed per month') && log.includes('Added a team member') && log.includes(P.owner[1]) && !/app_config|staff\.added|[{}]/.test(log));
  await o.page.selectOption('select[aria-label=Show]', 'staff.'); await o.page.waitForFunction(() => !document.querySelector('tbody').textContent.includes('Changed an app setting'));
  t('audit filter works', true);
  await shot(o.page, '4-audit');
  t('owner pages: nothing scrolls sideways', await noSideScroll(o.page));

  // 3. finance: fewer sections, and the server refuses the rest
  const f = await person(browser, 'finance');
  await f.signIn(); await f.page.waitForSelector('.tile');
  const fnav = await f.page.$$eval('nav a', (a) => a.map((x) => x.textContent));
  t('finance sees only its sections', fnav.join() === 'Overview,Users,Emails,Money,Analytics,Audit log,My security', fnav);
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
  // the email writer on a phone: fills the screen, nothing cut off sideways, Send always in reach, Write / Preview tabs
  const ph = await person(browser, 'owner', { viewport: { width: 393, height: 760 } }); await ph.signIn(); await ph.page.waitForSelector('.page h1');
  await ph.page.goto(BASE + '/#/users/' + P.outsider[0]); await ph.page.click('button:has-text("Send an email")');
  await ph.page.waitForFunction(() => document.querySelector('#mail-message')?.value.length > 10); await ph.page.waitForTimeout(400);
  const fit = await ph.page.evaluate(() => { const d = document.querySelector('.mailbox').getBoundingClientRect(), b = document.querySelector('.mailbar .btn.primary').getBoundingClientRect();
    const wide = [...document.querySelectorAll('.mailbox *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length;
    return { full: d.top === 0 && d.left === 0 && Math.round(d.width) === innerWidth && Math.round(d.height) === innerHeight, wide, send: b.bottom <= innerHeight && b.top > 0, look: !!document.querySelector('.maillook').offsetParent }; });
  t('phone: email writer fills the screen, nothing cut off, Send in reach', fit.full && fit.wide === 0 && fit.send && !fit.look, JSON.stringify(fit));
  if (process.env.SHOTS) await ph.page.screenshot({ path: `${process.env.SHOTS}/8-phone-email-write.png` });
  await ph.page.click('.mailtabs button:has-text("Preview")'); await ph.page.waitForTimeout(250);
  t('phone: Preview tab shows the email', await ph.page.locator('.mailcard').isVisible() && !(await ph.page.locator('#mail-message').isVisible()));
  if (process.env.SHOTS) await ph.page.screenshot({ path: `${process.env.SHOTS}/8-phone-email-preview.png` });
  t('pop-ups cover the whole screen', await ph.page.evaluate(() => { const v = document.querySelector('.veil').getBoundingClientRect(); return v.top === 0 && v.height === innerHeight && document.querySelector('.veil').parentElement === document.body; }));
  await ph.page.click('.mailhead .iconbtn'); await ph.page.waitForSelector('.mailbox', { state: 'detached' }); t('phone: X closes the writer', true);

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
  clean();
}
console.log(`${pass} / ${pass + fail} passed`); process.exit(fail ? 1 : 0);
