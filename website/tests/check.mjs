// Browser test of the built website. Run:  npm run build && npx serve dist (or any static server on :4321) && npm run check
// Waitlist and contact tests write to the dev database with addresses ending in .invalid; supabase/tests/site_web_cleanup is done by the caller.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // the globally installed Playwright (NODE_PATH) or a local one
const BASE = process.env.SITE || 'http://localhost:4321';
const R = []; const t = (name, ok, got = '') => { R.push(!!ok); console.log(ok ? 'PASS' : 'FAIL', name, got ? '-> ' + String(got).slice(0, 140) : ''); };
const b = await chromium.launch();
const errs = [];
const open = async (path, opt = {}) => { const p = await b.newPage({ viewport: { width: 390, height: 844 }, ...opt }); p.on('pageerror', (e) => errs.push(path + ' ' + e)); p.on('console', (m) => m.type() === 'error' && errs.push(path + ' ' + m.text())); await p.goto(BASE + path, { waitUntil: 'networkidle' }); return p; };

// 1. every page, every site language, small phone: nothing wider than the screen, one h1, a title, noindex while in preview
const pages = ['', 'features/', 'languages/', 'community/', 'plans/', 'safety/', 'teachers/', 'about/', 'help/', 'contact/', 'press/', 'room/', 'user/', 'flick/', 'lesson/', 'club/', 'unsubscribe/', 'legal/terms/', 'legal/privacy/', 'legal/guidelines/', 'legal/cookies/'];
for (const l of ['', 'fr/', 'es/', 'pt/', 'de/', 'it/', 'ja/', 'ar/']) {
  let bad = [];
  const p = await open('/' + l, { viewport: { width: 320, height: 568 } });
  for (const pg of pages) {
    await p.goto(BASE + '/' + l + pg, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('main h1').length, title: document.title, lang: document.documentElement.lang, dir: document.documentElement.dir, robots: document.querySelector('meta[name=robots]')?.content ?? '', alt: document.querySelectorAll('link[rel=alternate][hreflang]').length, noalt: [...document.querySelectorAll('main img:not([alt])')].length }));
    if (r.over > 0 || r.h1 !== 1 || !r.title.includes('TalkAmigo') || r.lang !== (l.slice(0, 2) || 'en') || !r.robots.includes('noindex') || r.alt !== 9 || r.dir !== (l === 'ar/' ? 'rtl' : 'ltr') || r.noalt) bad.push(pg + JSON.stringify(r));
  }
  t(`all ${pages.length} pages fit a 320px phone, one heading, right language (${l || 'en/'})`, bad.length === 0, bad.join(' | '));
  await p.close();
}

// 2. moving between pages keeps the same document (smooth transition, no full reload); language switch; menu
{
  const p = await open('/', { viewport: { width: 1280, height: 800 } });
  await p.evaluate(() => (window.__same = 1));
  await p.click('.nav a[href="/features/"]'); await p.waitForURL('**/features/');
  t('page-to-page navigation without a full reload', await p.evaluate(() => window.__same === 1));
  t('current page marked in the menu', await p.getAttribute('.nav a[href="/features/"]', 'aria-current') === 'page');
  await p.selectOption('#langsel', '/fr/features/'); await p.waitForURL('**/fr/features/');
  t('language switch keeps you on the same page', (await p.textContent('main h1')).includes('parler vraiment'));
  await p.close();
  const m = await open('/');
  await m.click('#menubtn'); t('phone menu opens', await m.evaluate(() => document.querySelector('#sheet').classList.contains('open')));
  await m.click('#sheet a[href="/safety/"]'); await m.waitForURL('**/safety/');
  t('phone menu closes after choosing a page', await m.evaluate(() => !document.querySelector('#sheet').classList.contains('open')));
  await m.close();
}

// 3. the pinned phone changes screen as you scroll; hero chips change the bubbles
{
  const p = await open('/', { viewport: { width: 1280, height: 800 } });
  await p.click('#chips .chip:nth-child(2)'); t('language chip changes the greeting', (await p.textContent('#bub1')).includes('Hola'));
  await p.evaluate(() => document.querySelector('.step[data-step="3"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(700);
  t('phone shows the Flicks screen at the Flicks step', await p.evaluate(() => document.querySelector('.pin-phone .scr.on img').src.includes('flicks')));
  t('real app screens load', await p.evaluate(() => [...document.querySelectorAll('.pin-phone img')].every((i) => i.complete && i.naturalWidth === 600)));
  await p.close();
}

// 4. waiting list form
{
  const p = await open('/es/');
  await p.fill('#wlEmail', 'nope'); await p.click('#wl button[type=submit]');
  t('bad email is refused in the page language', (await p.textContent('#wlMsg')).includes('correo válido'));
  await p.fill('#wlEmail', 'Web-E2E@WaitTest.invalid'); await p.click('#wl button[type=submit]');
  t('consent is required', (await p.textContent('#wlMsg')).includes('Marca la casilla'));
  await p.click('#wl [data-platform=android]'); await p.selectOption('#wlLearning', 'fr'); await p.selectOption('#wl select[name=country]', 'ES'); await p.check('#wl input[name=consent]');
  await p.click('#wl button[type=submit]'); await p.waitForFunction(() => document.querySelector('#wlMsg').textContent.includes('lista'), null, { timeout: 15000 }).catch(() => {});
  t('joining the waiting list works', (await p.textContent('#wlMsg')).includes('Ya estás en la lista'), await p.textContent('#wlMsg'));
  t('form is cleared after joining', (await p.inputValue('#wlEmail')) === '');
  await p.close();
  const u = await open('/unsubscribe/');
  t('unsubscribe page without a link token explains what to do', (await u.textContent('#unsubMsg')).includes('incomplete') && await u.isHidden('#unsub button'));
  await u.close();
}

// 5. contact form
{
  const p = await open('/contact/');
  await p.click('#contact button[type=submit]'); t('empty contact form is refused', (await p.textContent('#cMsg')).includes('Fill in'));
  await p.fill('#contact [name=name]', 'Web test'); await p.fill('#contact [name=email]', 'web-e2e@waittest.invalid'); await p.fill('#contact [name=message]', 'Automatic test message, please ignore.');
  await p.click('#contact button[type=submit]'); await p.waitForFunction(() => document.querySelector('#cMsg').classList.contains('ok'), null, { timeout: 15000 }).catch(() => {});
  t('contact message is sent', (await p.textContent('#cMsg')).includes('Thank you'), await p.textContent('#cMsg'));
  await p.close();
}

// 6. what the team publishes in the admin website shows up (backend answers are simulated here, so nothing is published for real)
{
  const fake = (over) => async (route) => { const a = route.request().postDataJSON(); const base = { settings: { maintenance: false, contact_email: 'hello@example.invalid' }, items: [], plans: [{ key: 'standard', name: 'Standard', tagline: 'Free', benefits: ['A brand new benefit'] }, { key: 'plus', name: 'Plus', tagline: null, benefits: ['Live subtitles'] }] }; await route.fulfill({ json: { ...base, ...over(a) } }); };
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.route('**/rpc/site_public', fake((a) => a.p_kind === 'banner' ? { items: [{ kind: 'banner', slug: 'x', content: { title: 'Launch news', description: '<b>bold</b>' } }] } : a.p_slug === 'faq' ? { items: [{ kind: 'page', slug: 'faq', content: { blocks: [{ type: 'hero', title: 'Questions from admin' }, { type: 'faq', items: 'New question? | New answer.\nSecond? | Yes.' }, { type: 'text', title: 'More', text: 'One.\n\nTwo <script>alert(1)</script>' }, { type: 'cta', button: 'Bad', url: 'javascript:alert(1)' }] } }] } : {}));
  await p.goto(BASE + '/help/', { waitUntil: 'networkidle' });
  t('banner from admin is shown as plain text', (await p.textContent('#banner')).includes('Launch news · <b>bold</b>') && await p.evaluate(() => !document.querySelector('#banner b')));
  t('questions published in admin replace the built-in ones', await p.evaluate(() => document.querySelectorAll('#faq details').length === 2 && document.querySelector('#faq summary').textContent === 'New question?'));
  t('page heading can be changed from admin', (await p.textContent('main h1')) === 'Questions from admin');
  t('admin text can never run as code; unsafe links are dropped', await p.evaluate(() => !document.querySelector('[data-cms=extra] script') && document.querySelectorAll('[data-cms=extra] .prose p').length === 2 && !document.querySelector('[data-cms=extra] a')));
  await p.goto(BASE + '/fr/plans/', { waitUntil: 'networkidle' });
  t('memberships come from the backend (switched-off plan disappears, known benefits are translated)', await p.evaluate(() => { const c = [...document.querySelectorAll('[data-cms=plans] .tile')]; return c.length === 2 && c[0].textContent.includes('Gratuit') && c[0].textContent.includes('A brand new benefit') && c[1].textContent.includes('Sous-titres en direct'); }));
  await p.goto(BASE + '/contact/', { waitUntil: 'networkidle' });
  t('contact email comes from admin settings', (await p.textContent('[data-cms=email] a')) === 'hello@example.invalid');
  await p.close();
  const l = await b.newPage(); await l.route('**/rpc/site_public', fake((a) => a.p_kind === 'legal' ? { items: [{ kind: 'legal', slug: 'terms', content: { blocks: [{ type: 'text', title: '1. Rules', text: 'Final wording.' }] } }] } : {}));
  await l.goto(BASE + '/legal/terms/', { waitUntil: 'networkidle' });
  t('legal text published in admin replaces the placeholder and the draft label', await l.evaluate(() => document.querySelector('[data-cms=body]').textContent.includes('Final wording.') && !document.querySelector('[data-cms=draft]')));
  await l.close();
  const m = await b.newPage(); await m.route('**/rpc/site_public', fake(() => ({ settings: { maintenance: true, maintenance_message: 'Back at noon.' } })));
  await m.goto(BASE + '/', { waitUntil: 'networkidle' });
  t('maintenance mode from admin hides the site and shows the message', await m.evaluate(() => document.querySelector('main').hidden && !document.querySelector('#maint').hidden && document.querySelector('#maintMsg').textContent === 'Back at noon.'));
  await m.close();
  const o = await b.newPage(); await o.route('**/rpc/site_public', (r) => r.abort());
  await o.goto(BASE + '/plans/', { waitUntil: 'networkidle' });
  t('if the backend is down the site still shows its built-in text', await o.evaluate(() => !document.querySelector('main').hidden && document.querySelectorAll('[data-cms=plans] .tile').length === 3));
  await o.close();
}

// 7. reduced motion and keyboard
{
  const p = await open('/', { reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  t('reduced motion: nothing waits to animate in', await p.evaluate(() => document.querySelectorAll('.rise.wait').length === 0));
  await p.keyboard.press('Tab'); t('first Tab reaches "Skip to content"', await p.evaluate(() => document.activeElement.classList.contains('skip')));
  await p.close();
}
// 8. added 5 Dec: sitemap, link pages, press page, prices, teacher form, page-view counting
{
  const sm = await (await fetch(BASE + '/sitemap.xml')).text(), rb = await (await fetch(BASE + '/robots.txt')).text();
  t('sitemap lists every public page in eight languages', (sm.match(/<url>/g) || []).length === 120 && sm.includes('/ar/safety/</loc>') && sm.includes('/fr/press/</loc>') && sm.includes('/es/legal/privacy/</loc>'), (sm.match(/<url>/g) || []).length);
  t('sitemap leaves out link pages and unsubscribe', !/\/(room|user|flick|lesson|club|unsubscribe)\//.test(sm));
  t('preview: robots.txt still blocks search engines', rb.includes('Disallow: /') && !rb.includes('Allow: /\n'));
  { const sp = await open('/es/'); const og = await sp.getAttribute('meta[property="og:image"]', 'content'); const r = await fetch(BASE + new URL(og).pathname);
    t('share picture: each language has its own, and the file is there', og.endsWith('/img/share-es.jpg') && r.ok && r.headers.get('content-type').includes('jpeg') && (await sp.getAttribute('meta[name="twitter:card"]', 'content')) === 'summary_large_image', og); await sp.close(); }
  for (const l of ['pt', 'de', 'it', 'ja', 'ar']) { const r = await fetch(BASE + `/img/share-${l}.jpg`); await r.arrayBuffer(); const c = await fetch(BASE + `/screens/${l}/chat.webp`); await c.arrayBuffer();
    t(`${l}: own share picture and own phone screens`, r.ok && c.ok && c.headers.get('content-type').includes('webp')); }
  { const ap = await open('/ar/'); const r = await ap.evaluate(() => ({ dir: getComputedStyle(document.body).direction, mark: getComputedStyle(document.querySelector('.mark')).direction, n: document.querySelectorAll('#langsel option').length, h: document.querySelector('.hero h1').textContent.trim() }));
    t('Arabic: page reads right to left, the name TalkAmigo stays left to right, 8 languages in the picker', r.dir === 'rtl' && r.mark === 'ltr' && r.n === 8, JSON.stringify(r)); await ap.close(); }
  { const lp = await open('/fr/'); const o = await lp.$$eval('#wlLearning option', (x) => x.map((e) => [e.value, e.textContent]));
    t('waiting list offers all 50 languages, named in the page language', o.length === 51 && o.some(([v, n]) => v === 'ko' && n === 'Coréen') && o.some(([v, n]) => v === 'zh' && n === 'Chinois (mandarin)') && new Set(o.map((x) => x[0])).size === 51 && o.slice(1).every(([v]) => /^[a-z]{2,3}$/.test(v)), o.length);
    const ch = await lp.$$eval('#chips button.chip', (x) => x.map((e) => e.dataset.code).join());
    t('hero chips: popular languages except the page language, with Korean and Mandarin', ch === 'es,en,ja,ko,zh,de', ch);
    await lp.click('#chips button[data-code=ko]');
    t('picking Korean changes the greeting and pre-fills the form', (await lp.textContent('#bub1')) === '안녕하세요' && (await lp.inputValue('#wlLearning')) === 'ko');
    await lp.click('#chips a.more'); t('"More languages" goes to the form', lp.url().endsWith('#waitlist')); await lp.close(); }
  const p = await open('/fr/room/?id=abc123');
  t('a shared room link lands on a page with the waiting list (French)', await p.evaluate(() => document.querySelector('main h1').textContent === 'Un salon sur TalkAmigo' && !!document.querySelector('#wl') && document.querySelector('meta[name=robots]').content.includes('noindex')));
  await p.goto(BASE + '/press/', { waitUntil: 'networkidle' });
  const dl = await p.getAttribute('a[download]', 'href');
  t('press page: the icon can be downloaded', (await fetch(BASE + dl)).ok && (await p.locator('.sw').count()) === 3, dl);
  await p.close();

  const plans = [{ key: 'standard', name: 'Standard', tagline: 'Free', benefits: ['a'], products: [] }, { key: 'plus', name: 'Plus', tagline: 'More', benefits: ['b'], products: [{ id: 'plus_monthly', period: 'month', currency: 'eur', ref_price_minor: 1234 }] },
    { key: 'infinity', name: 'Infinity', tagline: 'Life', benefits: ['c'], products: [{ id: 'infinity_lifetime', period: 'once', currency: 'eur', ref_price_minor: 19999 }, { id: 'odd', period: 'decade', currency: 'eur', ref_price_minor: 5 }] }];
  const withPrices = (show) => (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ settings: { show_prices: show }, items: [], plans }) });
  const on = await b.newPage(); await on.route('**/rpc/site_public', withPrices(true)); await on.goto(BASE + '/fr/plans/', { waitUntil: 'networkidle' });
  const txt = (await on.textContent('[data-cms=plans]')).replace(/\s/g, ' ');
  t('prices switched on in admin: shown from the plans list, written the French way', txt.includes('12,34 € / mois') && txt.includes('199,99 € · paiement unique') && !(await on.locator('[data-cms=pricenote]').isHidden()), txt.slice(0, 200));
  t('a price with an unknown period is left out, not guessed', !txt.includes('0,05'));
  await on.goto(BASE + '/fr/', { waitUntil: 'networkidle' });
  t('home page never shows prices', (await on.locator('.prices').count()) === 0);
  await on.close();
  const off = await b.newPage(); await off.route('**/rpc/site_public', withPrices(false)); await off.goto(BASE + '/plans/', { waitUntil: 'networkidle' });
  t('prices switched off in admin: none shown, note hidden', (await off.locator('.prices').count()) === 0 && await off.locator('[data-cms=pricenote]').isHidden());
  await off.close();

  const f = await open('/teachers/');
  await f.click('#teachForm button[type=submit]');
  t('teacher form: empty form explains what is missing', (await f.textContent('#tMsg')).includes('Fill in your name'));
  await f.fill('#teachForm [name=name]', 'Web Test'); await f.fill('#teachForm [name=email]', 'web-e2e@teachtest.invalid'); await f.fill('#teachForm [name=teaches]', 'Spanish');
  await f.click('#teachForm button[type=submit]');
  t('teacher form: needs the tick box', (await f.textContent('#tMsg')).includes('Tick the box'));
  await f.check('#teachForm [name=consent]'); await f.selectOption('#teachForm [name=experience]', '1to3'); await f.click('#teachForm button[type=submit]');
  await f.waitForFunction(() => document.querySelector('#tMsg').classList.contains('ok') || document.querySelector('#tMsg').textContent.includes("didn't"), null, { timeout: 15000 });
  t('teacher form: sent, thanked, form emptied', (await f.textContent('#tMsg')).includes('Thank you') && (await f.inputValue('#teachForm [name=name]')) === '');
  await f.close();

  // page views: this test browser is automated, so by default nothing may be sent
  const seen = []; const spy = async (pg) => pg.route('**/rpc/site_visit', (r) => { seen.push(r.request().postDataJSON()); r.fulfill({ status: 204, body: '' }); });
  const a = await b.newPage({ viewport: { width: 390, height: 844 } }); await spy(a); await a.goto(BASE + '/', { waitUntil: 'networkidle' });
  t('automated browsers are not counted', seen.length === 0, JSON.stringify(seen));
  await a.close();
  const h = await b.newPage({ viewport: { width: 1280, height: 800 } }); await spy(h);
  await h.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await h.goto(BASE + '/fr/', { waitUntil: 'networkidle', referer: 'https://www.example.org/some/page?x=1' });
  await h.click('.nav a[href="/fr/features/"]'); await h.waitForURL('**/fr/features/'); await h.waitForTimeout(600);
  t('a person is counted once per page: address, language, screen, arrival site', seen.length === 2 && seen[0].p_path === '/fr/' && seen[0].p_locale === 'fr' && seen[0].p_device === 'desktop' && seen[0].p_entry === true && seen[0].p_ref === 'www.example.org'
    && seen[1].p_path === '/fr/features/' && seen[1].p_entry === false && seen[1].p_ref === '', JSON.stringify(seen));
  t('only those five facts are sent', seen.every((x) => Object.keys(x).sort().join() === 'p_device,p_entry,p_locale,p_path,p_ref'));
  t('no cookie and nothing stored on the device', (await h.context().cookies()).length === 0 && await h.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0));
  await h.close(); seen.length = 0;
  const d = await b.newPage(); await spy(d);
  await d.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }); });
  await d.goto(BASE + '/', { waitUntil: 'networkidle' });
  t('"do not track" browsers are not counted', seen.length === 0);
  await d.close();
}
t('no browser errors on any page', errs.filter((e) => !e.includes('ERR_FAILED')).length === 0, errs.join(' | '));
await b.close();
console.log(`\n${R.filter(Boolean).length}/${R.length} passed`); process.exit(R.every(Boolean) ? 0 : 1);
