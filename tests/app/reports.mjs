// Reports made in the app reach the team; the status shown to the member comes from the team's decision.
// Run: NODE_PATH=$(npm root -g) node tests/app/reports.mjs   (uses a temporary member, removed at the end)
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const src = fs.readFileSync(new URL('../../src/web/page.ts', import.meta.url), 'utf8');
const html = JSON.parse(src.slice(src.indexOf('= ') + 2, src.lastIndexOf(';')));
const REF = 'geocnrdnmcvadmbfnuyn', U = '00000000-0000-4000-8000-0000000a99e1';
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json', `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
const asUser = (sql) => q(`set local role authenticated; set local request.jwt.claims = '{"sub":"${U}","role":"authenticated"}'; ${sql}`);
const lit = (v) => v == null ? 'null' : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : `'${String(v).replace(/'/g, "''")}'`;
let pass = 0, fail = 0; const ok = (c, n, x) => { c ? pass++ : fail++; console.log((c ? '  ok  ' : 'FAIL  ') + n + (c ? '' : '  → ' + JSON.stringify(x))); };
const clean = () => q(`delete from reports where reporter_id='${U}'; delete from auth.users where id='${U}';`);
clean(); q(`insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at, instance_id) values ('${U}','authenticated','authenticated','app-report@test.invalid',now(),now(),now(),'00000000-0000-0000-0000-000000000000');`);
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.route('https://app.talkamigo.local/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
let down = false;
await page.route('**/rest/v1/rpc/report_create', (r) => { if (down) return r.abort(); const a = JSON.parse(r.request().postData());
  const res = asUser(`select report_create(${lit(a.p_kind)}, ${lit(a.p_id)}, ${lit(a.p_reason)}, ${lit(a.p_note)}, ${a.p_target_user ? lit(a.p_target_user) + '::uuid' : 'null'}, ${lit(a.p_evidence)}) as r;`);
  if (!Array.isArray(res)) return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: res.message || 'error' }) });
  r.fulfill({ contentType: 'application/json', body: JSON.stringify(res[0].r) }); });
await page.route('**/rest/v1/reports?**', (r) => { const ids = (decodeURIComponent(r.request().url()).match(/in\.\(([^)]*)\)/) || [, ''])[1].split(',').filter((x) => /^[0-9a-f-]{36}$/.test(x));
  r.fulfill({ contentType: 'application/json', body: JSON.stringify(asUser(`select id,status from reports where id in (${ids.map((x) => `'${x}'`).join(',') || 'null'});`)) }); });
try {
  await page.goto('https://app.talkamigo.local/'); await page.waitForFunction(() => window.repSend);
  await page.evaluate((u) => { localStorage.setItem('ta_sb', JSON.stringify({ access_token: 'test', refresh_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: u } })); S.onboarded = true; S.sbUid = u; S.sbProfile = true; S.reports = []; render(); }, U);
  // 1. report a message in a chat (the message and the 10 before it go with it)
  const ref = await page.evaluate(() => { const cid = Object.keys(S.chats).find((k) => S.chats[k].msgs.length >= 2); const c = S.chats[cid]; while (c.msgs.length < 14) c.msgs.push({ f: 'them', t: 'message ' + c.msgs.length }); const i = c.msgs.length - 1; UI.repBlock = false; UI.sheet = { t: 'rep', k: 'msg', id: cid + ':' + i, by: cid }; render(); return { cid, i, name: P[cid].name }; });
  await page.waitForSelector('[data-a="rep-go"]'); if (process.env.SHOTS) await page.screenshot({ path: (process.env.SHOTS || '.') + '/report-sheet.png' });
  await page.click('[data-a="rep-go"][data-v="Asking for money or personal details"]');
  await page.waitForFunction(() => S.reports[0] && S.reports[0].sid, null, { timeout: 30000 });
  let rows = q(`select target_kind,target_id,reason,severity,status,target_user,evidence from reports where reporter_id='${U}' order by created_at`);
  ok(rows.length === 1 && rows[0].target_kind === 'message' && rows[0].reason === 'scam' && rows[0].status === 'open', 'message report is in the team list', rows);
  ok(rows[0].evidence.messages.length === 11 && rows[0].evidence.shown_name === ref.name && rows[0].evidence.not_a_real_account === true, 'the message + 10 before it are attached; sample people are marked as not real accounts', rows[0].evidence);
  ok(await page.evaluate(() => /Thanks for telling us/.test(document.querySelector('.veil').innerText)), 'member sees the thank-you');
  // 2. danger report is top priority
  await page.evaluate(() => { const id = Object.keys(P).find((k) => k !== 'me'); UI.sheet = { t: 'rep', k: 'user', id, by: id }; render(); });
  await page.click('[data-a="rep-go"][data-v="Someone may be in danger"]');
  await page.waitForFunction(() => S.reports[0].sid && S.reports.length === 2, null, { timeout: 30000 });
  rows = q(`select target_kind,reason,severity from reports where reporter_id='${U}' order by created_at`);
  ok(rows[1].target_kind === 'profile' && rows[1].reason === 'danger' && rows[1].severity === 1, 'danger report: profile, top priority', rows[1]);
  // 3. no connection → waits, then goes out by itself
  down = true;
  await page.evaluate(() => { const r = S.rooms[0]; UI.sheet = { t: 'rep', k: 'room', id: r.id, by: r.host }; render(); });
  await page.click('[data-a="rep-go"][data-v="Hate speech"]'); await page.waitForTimeout(2500);
  ok(await page.evaluate(() => S.reports[0].wait === 1 && !S.reports[0].sid && S.reports[0].st === 'Under review'), 'no connection: the report waits on the phone');
  down = false; await page.evaluate(() => window.repSend());
  await page.waitForFunction(() => S.reports[0].sid, null, { timeout: 30000 });
  rows = q(`select target_kind,reason,evidence->>'title' t from reports where reporter_id='${U}' order by created_at`);
  ok(rows.length === 3 && rows[2].target_kind === 'room' && rows[2].reason === 'hate' && rows[2].t, 'sent once the connection is back', rows[2]);
  // 4. no pretend "action taken"
  await page.waitForTimeout(10000);
  ok(await page.evaluate(() => S.reports.every((r) => r.st === 'Under review')), 'status stays "Under review" until the team decides');
  // 5. the team decides → the member's status follows
  q(`update reports set status='actioned', decision='test decision', decided_at=now() where reporter_id='${U}' and reason='scam'; update reports set status='dismissed', decision='test decision', decided_at=now() where reporter_id='${U}' and reason='hate';`);
  await page.evaluate(() => window.repSync(true));
  await page.waitForFunction(() => S.reports.filter((r) => r.st !== 'Under review').length === 2, null, { timeout: 30000 });
  const sts = await page.evaluate(() => S.reports.map((r) => r.why + ' = ' + r.st));
  ok(sts.includes('Asking for money or personal details = Action taken') && sts.includes('Hate speech = Reviewed') && sts.includes('Someone may be in danger = Under review'), 'statuses follow the team', sts);
  await page.evaluate(() => { UI.sheet = null; act0('go', 'set:status'); }); await page.waitForTimeout(700); if (process.env.SHOTS) await page.screenshot({ path: (process.env.SHOTS || '.') + '/report-status.png' });
  // 6. French
  await page.evaluate(() => { S.prefs.appLang = 'Français'; render(); }); await page.waitForTimeout(500);
  if (process.env.SHOTS) await page.screenshot({ path: (process.env.SHOTS || '.') + '/report-status-fr.png' }); const fr = await page.evaluate(() => document.querySelector('#phone').innerText);
  ok(/Examiné/.test(fr) && /Mesure prise/.test(fr), 'status wording is translated (French)', fr.slice(0, 600));
  ok(errs.length === 0, 'no page errors', errs);
} finally { clean(); }
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
