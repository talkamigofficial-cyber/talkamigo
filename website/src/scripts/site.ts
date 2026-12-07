// Everything that runs in the visitor's browser: menu, scroll effects, the two forms, and reading what the team
// published in the admin website (banner, maintenance mode, memberships, questions, legal texts, page changes).
// Text coming from the backend is always inserted as plain text, never as HTML.
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import { priceLines, type Product } from '../data/price';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag: string, text?: string, cls?: string) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.code)) || String(r.status));
  return j as T;
}

/* ── menu ── */
function menu() {
  const sheet = $('#sheet'), btn = $('#menubtn');
  if (!sheet || !btn) return;
  const set = (open: boolean) => { sheet.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); sheet.toggleAttribute('inert', !open); document.documentElement.style.overflow = open ? 'hidden' : ''; };
  set(false);
  btn.onclick = () => set(!sheet.classList.contains('open'));
  sheet.onclick = (e) => { if ((e.target as HTMLElement).closest('a')) set(false); };
  document.onkeydown = (e) => { if (e.key === 'Escape') set(false); };
  const sel = $<HTMLSelectElement>('#langsel');
  if (sel) sel.onchange = () => { location.href = sel.value; };
}

/* ── scroll effects ── */
function motion() {
  if (!('IntersectionObserver' in window)) { $$('.step').forEach((s) => s.classList.add('on')); return; }
  const steps = $$('.step'), scrs = $$('.pin-phone .scr');
  if (steps.length) {
    const so = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const i = +(e.target as HTMLElement).dataset.step!; steps.forEach((s, n) => s.classList.toggle('on', n === i)); scrs.forEach((s, n) => s.classList.toggle('on', n === i)); }), { rootMargin: '-55% 0px -40% 0px' });
    steps.forEach((s) => so.observe(s));
  }
  if (reduce()) return;
  const ro = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('wait'); ro.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rise').forEach((n) => { if (n.getBoundingClientRect().top > innerHeight) { n.classList.add('wait'); ro.observe(n); } });
}

/* ── hero: "I'm learning" chips change the greeting bubbles and pre-fill the waitlist ── */
function hero() {
  const chips = $$<HTMLButtonElement>('#chips button.chip');
  chips.forEach((b) => (b.onclick = () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    const b1 = $('#bub1'), b3 = $('#bub3'); if (b1) b1.textContent = b.dataset.a!; if (b3) b3.textContent = b.dataset.b!;
    const sel = $<HTMLSelectElement>('#wlLearning'); if (sel) sel.value = b.dataset.code!;
  }));
}

/* ── waiting list ── */
function waitlist() {
  const f = $<HTMLFormElement>('#wl'); if (!f) return;
  const msg = $('#wlMsg', f)!, btn = $<HTMLButtonElement>('button[type=submit]', f)!, d = f.dataset, label = btn.textContent;
  const seg = $$<HTMLButtonElement>('[data-platform]', f);
  seg.forEach((b) => (b.onclick = () => seg.forEach((c) => c.setAttribute('aria-pressed', String(c === b)))));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) { msg.textContent = d.badEmail!; (f.elements.namedItem('email') as HTMLElement).focus(); return; }
    if (!(f.elements.namedItem('consent') as HTMLInputElement).checked) { msg.textContent = d.needConsent!; return; }
    btn.disabled = true; btn.textContent = d.sending!; msg.textContent = '';
    const p = new URLSearchParams(location.search);
    try {
      await rpc('site_waitlist_join', { p_email: v('email'), p_consent: true, p_platform: seg.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.platform ?? null,
        p_learning: v('learning') || null, p_country: v('country') || null, p_locale: document.documentElement.lang, p_source: p.get('utm_source') || p.get('ref') || null, p_website: v('website') });
      f.reset(); msg.textContent = d.ok!;
    } catch (err) { msg.textContent = String(err).includes('too_many') ? d.busy! : String(err).includes('bad_email') ? d.badEmail! : d.fail!; }
    btn.disabled = false; btn.textContent = label;
  };
}

/* ── contact form ── */
function contact() {
  const f = $<HTMLFormElement>('#contact'); if (!f) return;
  const msg = $('#cMsg', f)!, btn = $<HTMLButtonElement>('button[type=submit]', f)!, d = f.dataset, label = btn.textContent;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement).value ?? '').trim();
    msg.classList.remove('ok');
    if (!v('name') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')) || v('message').length < 5) { msg.textContent = d.bad!; return; }
    if (v('website')) { f.reset(); msg.textContent = d.ok!; return; }            // hidden field only robots fill in
    btn.disabled = true; btn.textContent = d.sending!; msg.textContent = '';
    try {
      await rpc('site_enquiry_send', { p_name: v('name').slice(0, 80), p_email: v('email'), p_message: v('message').slice(0, 4000), p_topic: v('topic'), p_locale: document.documentElement.lang });
      f.reset(); msg.textContent = d.ok!; msg.classList.add('ok');
    } catch (err) { msg.textContent = String(err).includes('too_many') ? d.busy! : d.fail!; }
    btn.disabled = false; btn.textContent = label;
  };
}

/* ── "I'd like to teach" (Teachers page) ── */
function teach() {
  const f = $<HTMLFormElement>('#teachForm'); if (!f) return;
  const msg = $('#tMsg', f)!, btn = $<HTMLButtonElement>('button[type=submit]', f)!, d = f.dataset, label = btn.textContent;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement).value ?? '').trim();
    msg.classList.remove('ok');
    if (!v('name') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')) || !v('teaches')) { msg.textContent = d.bad!; return; }
    if (!(f.elements.namedItem('consent') as HTMLInputElement).checked) { msg.textContent = d.needConsent!; return; }
    btn.disabled = true; btn.textContent = d.sending!; msg.textContent = '';
    try {
      await rpc('site_teacher_interest_send', { p_name: v('name').slice(0, 80), p_email: v('email'), p_teaches: v('teaches').slice(0, 120), p_consent: true, p_experience: v('experience') || null,
        p_country: v('country') || null, p_note: v('note').slice(0, 1000) || null, p_locale: document.documentElement.lang, p_website: v('website') });
      f.reset(); msg.textContent = d.ok!; msg.classList.add('ok');
    } catch (err) { msg.textContent = String(err).includes('too_many') ? d.busy! : d.fail!; }
    btn.disabled = false; btn.textContent = label;
  };
}

/* ── counting page views: totals only. No cookie, nothing stored on the device, nothing that identifies the visitor.
      Not counted: browsers that send "do not track" / Global Privacy Control, and automated browsers. ── */
let firstPage = true;
function visit() {
  const first = firstPage; firstPage = false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; webdriver?: boolean };
  if (n.doNotTrack === '1' || n.globalPrivacyControl || n.webdriver) return;
  const path = location.pathname; if (!/^\/[a-z0-9/_-]{0,80}$/.test(path)) return;
  let ref = '', entry = false;
  if (first) { try { const h = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; if (h !== location.hostname) { entry = true; ref = h; } } catch { entry = true; } }
  const device = innerWidth < 600 ? 'phone' : innerWidth < 1024 ? 'tablet' : 'desktop';
  void fetch(`${SUPABASE_URL}/rest/v1/rpc/site_visit`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_path: path, p_locale: document.documentElement.lang || 'en', p_ref: ref, p_device: device, p_entry: entry }) }).catch(() => {});
}

/* ── leave the waiting list (link from our emails: /unsubscribe/?t=…) ── */
function unsubscribe() {
  const box = $('#unsub'); if (!box) return;
  const t = new URLSearchParams(location.search).get('t') ?? '', msg = $('#unsubMsg', box)!, btn = $<HTMLButtonElement>('button', box)!;
  if (!/^[0-9a-f-]{36}$/i.test(t)) { btn.hidden = true; msg.textContent = box.dataset.missing!; return; }
  btn.onclick = async () => { btn.disabled = true; try { await rpc('site_waitlist_leave', { p_token: t }); btn.hidden = true; msg.textContent = box.dataset.done!; } catch { btn.disabled = false; msg.textContent = box.dataset.fail!; } };
}

/* ── questions search ── */
function faqSearch() {
  const q = $<HTMLInputElement>('#q'); if (!q) return;
  q.oninput = () => { const flat = (x: string) => x.toLowerCase().replace(/[  \s]+/g, ' ').replace(/’/g, "'"); const t = flat(q.value.trim()); let n = 0; $$('#faq details').forEach((d) => { const hit = !t || flat(d.textContent!).includes(t); d.hidden = !hit; if (hit) n++; }); const none = $('#nores'); if (none) none.hidden = n > 0; };
}

/* ── what the team published in the admin website ── */
type Block = { type: string; title?: string; text?: string; items?: string; button?: string; url?: string; image?: string; alt?: string };
type Content = { title?: string; description?: string; blocks?: Block[] };
type Item = { kind: string; slug: string; locale: string; published_at: string; content: Content };
type Plan = { key: string; name: string; tagline: string | null; benefits: string[]; products?: Product[] };
type Site = { settings: { maintenance?: boolean; maintenance_message?: string; contact_email?: string; show_prices?: boolean } | null; items: Item[]; plans: Plan[] };

const pairs = (s?: string) => (s ?? '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0]);
const safeUrl = (u?: string) => { try { const x = new URL(u ?? '', location.origin); return x.origin === location.origin || x.protocol === 'https:' ? x.href : null; } catch { return null; } };
const safeImg = (u?: string) => { const s = safeUrl(u); return s && (s.startsWith(location.origin) || s.startsWith(SUPABASE_URL + '/storage/')) ? s : null; };

function faqList(items: string[][]) { const f = document.createDocumentFragment(); for (const [q, a] of items) { const d = el('details'); d.append(el('summary', q), el('p', a ?? '')); f.append(d); } return f; }
function planCards(plans: Plan[], box: HTMLElement, showPrices: boolean) {
  const tr = JSON.parse(box.dataset.tr || '{}') as { names?: Record<string, string>; taglines?: Record<string, string>; benefits?: Record<string, string>; per?: Record<string, string> };
  const brief = box.dataset.brief != null;
  box.replaceChildren(...plans.map((p) => {
    const t = el('div', undefined, 'tile' + (p.key === 'plus' && !brief ? ' best' : ''));
    t.append(el('h3', tr.names?.[p.key] ?? p.name));
    if (p.tagline) t.append(el('span', tr.taglines?.[p.tagline] ?? p.tagline, 'tag'));
    if (!brief && showPrices && tr.per) {
      const lines = priceLines(document.documentElement.lang || 'en', p.products, tr.per);
      if (lines.length) { const pr = el('p', undefined, 'prices'); for (const [m, l] of lines) { const sp = el('span'); sp.append(el('b', m), ' ' + l); pr.append(sp); } t.append(pr); }
    }
    if (!brief) { const ul = el('ul'); for (const b of p.benefits ?? []) ul.append(el('li', tr.benefits?.[b] ?? b)); t.append(ul); }
    return t;
  }));
}
function render(blocks: Block[], into: HTMLElement) {
  for (const b of blocks) {
    const sec = el('section', undefined, 'stack');
    if (b.title) sec.append(el('h2', b.title));
    if (b.type === 'text' && b.text) { const p = el('div', undefined, 'prose'); for (const para of b.text.split(/\n{2,}/)) p.append(el('p', para)); sec.append(p); }
    else if (b.type === 'image') { const src = safeImg(b.image); if (src) { const i = el('img') as HTMLImageElement; i.src = src; i.alt = b.alt ?? ''; i.loading = 'lazy'; sec.append(i); } }
    else if (b.type === 'features') { const g = el('div', undefined, 'tiles'); for (const [t, x] of pairs(b.items)) { const c = el('div', undefined, 'tile'); c.append(el('h3', t), el('p', x ?? '')); g.append(c); } sec.append(g); }
    else if (b.type === 'faq') { const g = el('div', undefined, 'faq'); g.append(faqList(pairs(b.items))); sec.append(g); }
    else if (b.type === 'cta') { const u = safeUrl(b.url); if (u && b.button) { const a = el('a', b.button, 'btn') as HTMLAnchorElement; a.href = u; a.style.justifySelf = 'start'; sec.append(a); } }
    if (sec.childElementCount) into.append(sec);
  }
}

let shared: Promise<Site> | null = null;      // settings + banners are fetched once and kept while the visitor moves between pages
async function cms() {
  const lang = document.documentElement.lang || 'en', page = document.body.dataset.page ?? '', kind = document.body.dataset.kind ?? 'page';
  try {
    shared ??= rpc<Site>('site_public', { p_kind: 'banner', p_locale: lang });
    const base = await shared;
    const main = $('main')!, maint = $('#maint')!;
    const off = !!base.settings?.maintenance;
    main.hidden = off; maint.hidden = !off;
    if (off) { $('#maintMsg')!.textContent = base.settings?.maintenance_message || maint.dataset.default!; return; }
    const bn = base.items[0]?.content, bar = $('#banner');
    if (bar) { bar.hidden = !bn?.title; if (bn?.title) bar.textContent = bn.title + (bn.description ? ' · ' + bn.description : ''); }
    const mail = base.settings?.contact_email;
    $$('[data-cms="email"]').forEach((n) => { n.hidden = !mail; const a = $<HTMLAnchorElement>('a', n); if (a && mail) { a.textContent = mail; a.href = 'mailto:' + mail; } });
    const prices = base.settings?.show_prices === true;
    $$('[data-cms="plans"]').forEach((box) => { if (base.plans?.length) planCards(base.plans, box, prices); });
    $$('[data-cms="pricenote"]').forEach((n) => { n.hidden = !prices; });
    if (!page) return;
    const one = await rpc<Site>('site_public', { p_kind: kind, p_slug: page, p_locale: lang });
    const c = one.items[0]?.content; if (!c?.blocks?.length) return;
    const blocks = [...c.blocks];
    if (kind === 'legal') { const body = $('[data-cms="body"]'); if (body) { body.replaceChildren(); render(blocks, body); $('[data-cms="draft"]')?.remove(); } return; }
    const h = blocks.findIndex((b) => b.type === 'hero');
    if (h >= 0) { const [hb] = blocks.splice(h, 1); const t = $('[data-cms="title"]'), l = $('[data-cms="lede"]'); if (t && hb.title) t.textContent = hb.title; if (l && hb.text) l.textContent = hb.text; }
    const fq = $('[data-cms="faq"]'), fi = blocks.findIndex((b) => b.type === 'faq');
    if (fq && fi >= 0) { const [fb] = blocks.splice(fi, 1); fq.replaceChildren(faqList(pairs(fb.items))); }
    const extra = $('[data-cms="extra"]'); if (extra) { extra.replaceChildren(); render(blocks.filter((b) => b.type !== 'plans'), extra); }
  } catch { /* backend unreachable: the page keeps the text it was built with */ }
}

function start() { menu(); motion(); hero(); waitlist(); contact(); teach(); unsubscribe(); faqSearch(); void cms(); visit(); }
document.addEventListener('astro:page-load', start);
