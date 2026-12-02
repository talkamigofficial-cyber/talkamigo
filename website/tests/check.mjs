// Browser test of the built website. Run:  npm run build && npx serve dist (or any static server on :4321) && npm run check
// Waitlist and contact tests write to the dev database with addresses ending in .invalid; supabase/tests/site_web_cleanup is done by the caller.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // the globally installed Playwright (NODE_PATH) or a local one
const BASE = process.env.SITE || 'http://localhost:4321';
const R = []; const t = (name, ok, got = '') => { R.push(!!ok); console.log(ok ? 'PASS' : 'FAIL', name, got ? '-> ' + String(got).slice(0, 140) : ''); };
const b = await chromium.launch();
const errs = [];
const open = async (path, opt = {}) => { const p = await b.newPage({ viewport: { width: 390, height: 844 }, ...opt }); p.on('pageerror', (e) => errs.push(path + ' ' + e)); p.on('console', (m) => m.type() === 'error' && errs.push(path + ' ' + m.text())); await p.goto(BASE + path, { waitUntil: 'networkidle' }); return p; };

// 1. every page, three languages, small phone: nothing wider than the screen, one h1, a title, noindex while in preview
const pages = ['', 'features/', 'languages/', 'community/', 'plans/', 'safety/', 'teachers/', 'about/', 'help/', 'contact/', 'unsubscribe/', 'legal/terms/', 'legal/privacy/', 'legal/guidelines/', 'legal/cookies/'];
for (const l of ['', 'fr/', 'es/']) {
  let bad = [];
  const p = await open('/' + l, { viewport: { width: 320, height: 568 } });
  for (const pg of pages) {
    await p.goto(BASE + '/' + l + pg, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('main h1').length, title: document.title, lang: document.documentElement.lang, robots: document.querySelector('meta[name=robots]')?.content ?? '', alt: document.querySelectorAll('link[rel=alternate][hreflang]').length, noalt: [...document.querySelectorAll('main img:not([alt])')].length }));
    if (r.over > 0 || r.h1 !== 1 || !r.title.includes('TalkAmigo') || r.lang !== (l.slice(0, 2) || 'en') || !r.robots.includes('noindex') || r.alt !== 4 || r.noalt) bad.push(pg + JSON.stringify(r));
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
t('no browser errors on any page', errs.filter((e) => !e.includes('ERR_FAILED')).length === 0, errs.join(' | '));
await b.close();
console.log(`\n${R.filter(Boolean).length}/${R.length} passed`); process.exit(R.every(Boolean) ? 0 : 1);
