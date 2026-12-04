// The app follows the admin website: gifts, coin packs, plan prices and money settings come from the server.
// Run: NODE_PATH=$(npm root -g) node tests/app/catalogue.mjs   (changes a few rows on the dev server and puts them back)
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const src = fs.readFileSync(new URL('../../src/web/page.ts', import.meta.url), 'utf8');
const html = JSON.parse(src.slice(src.indexOf('= ') + 2, src.lastIndexOf(';')));
const REF = 'geocnrdnmcvadmbfnuyn';
const q = (sql) => JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer proxy-injected', '-H', 'Content-Type: application/json', `https://api.supabase.com/v1/projects/${REF}/database/query`, '-d', JSON.stringify({ query: sql })], { encoding: 'utf8' }));
let pass = 0, fail = 0; const ok = (c, n, x) => { c ? pass++ : fail++; console.log((c ? '  ok  ' : 'FAIL  ') + n + (c ? '' : '  → ' + JSON.stringify(x))); };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.route('https://app.talkamigo.local/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
const open = async () => { await page.goto('https://app.talkamigo.local/'); await page.waitForFunction(() => window.liveCat && localStorage.getItem('ta_live_cat'), null, { timeout: 30000 }); };
await open();
const st = () => page.evaluate(() => ({ gifts: GIFTS.map((g) => [g.id, g.name, g.cost, !!g.off]), cats: Object.keys(GCATS), packs: PACKS, pp: PP, boosts: Object.fromEntries(Object.entries(BOOSTS).map(([k, v]) => [k, v.cost])), day: GIFT_DAY, conf: GIFT_CONFIRM, sec: GIFT_SECURE, rate: DIAMOND_RATE, lesson: LESSON_PRICE, tiers: TIERS, tc: TIERS_C.GBP }));
const s0 = await st(); console.log(JSON.stringify(s0));
ok(s0.gifts.length === 8 && s0.gifts.every((g) => !g[3]), 'same 8 gifts as before, all on', s0.gifts);
ok(JSON.stringify(s0.packs) === JSON.stringify([[60, 0.99, ''], [310, 4.99, '+2%'], [630, 9.99, '+4%'], [3200, 49.99, '+5%'], [6500, 99.99, '+7%']]), 'coin packs from the server', s0.packs);
ok(s0.pp.week === 2.99 && s0.pp.month === 9.99 && s0.pp.year === 79.99 && s0.pp.life === 199.99, 'plan prices', s0.pp);
ok(s0.day === 20000 && s0.conf === 500 && s0.sec === 1000 && s0.rate === 0.25 && s0.lesson === 0.99, 'money settings', s0);
ok(JSON.stringify(s0.tiers) === '[[1000,18],[5000,95],[10000,200],[25000,510]]' && s0.tc.join() === '16,82,175,445', 'cash-out tiers', [s0.tiers, s0.tc]);
// the admin changes things → the app follows
const undo = [];
try {
  q(`update gifts set coins=24, name='Red rose' where key='rose'; update gifts set active=false where key='ghost';
     insert into gifts(key,name,emoji,coins,category,active,sort) values('zz_test_star','Star','⭐',60,'luxury',true,99);
     update coin_packs set coins=65 where product_id='coins_60';
     update plans set products = jsonb_set(products,'{1,ref_price_minor}','1099') where key='plus';
     update app_config set value='30' where key='diamond_rate_pct'; update app_config set value='15000' where key='gift_daily_limit_coins';
     update app_config set value=jsonb_set(value,'{profile,coins}','350') where key='boost_prices';`);
  undo.push(`update gifts set coins=20, name='Rose' where key='rose'; update gifts set active=true where key='ghost'; delete from gifts where key='zz_test_star';
     update coin_packs set coins=60 where product_id='coins_60';
     update plans set products = jsonb_set(products,'{1,ref_price_minor}','999') where key='plus';
     update app_config set value='25' where key='diamond_rate_pct'; update app_config set value='20000' where key='gift_daily_limit_coins';
     update app_config set value=jsonb_set(value,'{profile,coins}','300') where key='boost_prices';`);
  await page.evaluate(() => { localStorage.removeItem('x'); window.liveCat.load(true); });
  await page.waitForFunction(() => PP.month === 10.99, null, { timeout: 20000 });
  const s1 = await st(); console.log(JSON.stringify(s1));
  const g = Object.fromEntries(s1.gifts.map((x) => [x[0], x]));
  ok(g.rose[1] === 'Red rose' && g.rose[2] === 24, 'gift renamed and repriced', g.rose);
  ok(g.ghost[3] === true && !s1.cats.includes('Seasonal'), 'gift switched off disappears (and its empty tab)', [g.ghost, s1.cats]);
  ok(g.zz_test_star && g.zz_test_star[2] === 60 && !g.zz_test_star[3], 'new gift appears', g.zz_test_star);
  ok(s1.packs[0][0] === 65, 'coin pack changed', s1.packs[0]);
  ok(s1.rate === 0.3 && s1.day === 15000 && s1.boosts.profile === 350, 'settings changed', [s1.rate, s1.day, s1.boosts]);
  // what the member sees: gift sheet
  await page.evaluate(() => { S.onboarded = true; S.coins = 5000; UI.sheet = { t: 'gift', to: Object.keys(P).find((k) => k !== 'me') }; render(); });
  await page.waitForTimeout(600);
  const sheet = await page.evaluate(() => (document.querySelector('.giftgrid') || {}).innerText || '');
  ok(/Red rose/.test(sheet) && /Star/.test(sheet) && !/Ghost/.test(sheet), 'gift sheet shows the new list', sheet);
  await page.evaluate(() => { UI.giftSel = 'rose'; render(); });
  const line = await page.evaluate(() => document.querySelector('.veil') ? document.querySelector('.veil').innerText : '');
  ok(/7 Diamonds/.test(line) && /30%/.test(line) && /15,000/.test(line), 'gift sheet: 30% share and new daily limit', line.slice(0, 400));
  if (process.env.SHOTS) await page.screenshot({ path: (process.env.SHOTS || '.') + '/gift-sheet.png' });
  // restart with no connection: last known values stay
  await ctx.setOffline(true); await page.goto('https://app.talkamigo.local/'); await page.waitForFunction(() => window.liveCat); await page.waitForTimeout(500);
  const s2 = await st(); ok(s2.pp.month === 10.99 && s2.gifts.find((x) => x[0] === 'rose')[2] === 24, 'no connection: last known values are kept', s2.pp);
  await ctx.setOffline(false);
} finally { for (const u of undo) q(u); }
await page.evaluate(() => window.liveCat.load(true)); await page.waitForFunction(() => PP.month === 9.99, null, { timeout: 20000 });
ok((await st()).gifts.find((x) => x[0] === 'ghost')[3] === false, 'back to normal after undo');
ok(errs.length === 0, 'no page errors', errs);
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
