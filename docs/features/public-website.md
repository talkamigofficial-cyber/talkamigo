# Public website (first build, 3 Dec 2026)

**What it is:** the public TalkAmigo site in `website/` (Astro, static). Private preview: not deployed, hidden from search engines.

**Pages (English, French, Spanish):** Home, Features, Languages, Community, Memberships, Safety, Teachers, About us, FAQs, Contact,
Terms, Privacy, Community guidelines, Cookies, Unsubscribe, 404.

**Design:** the app's colours (white / near-black / red for actions, dark mode follows the device), system font, red hero from the app icon,
a pinned phone showing five real app screens that change as you scroll, pages cross-fade with a small lift, Reduce Motion respected.

**Honesty rules followed:** real app screens (example content, said on the page); stock photos labelled as models; no user numbers,
ratings, launch date, store badges or prices; no "100% safe" style promises; legal pages marked as drafts.

**Backend:** reads `site_public` (settings, banners, pages, legal, plans); contact form → `site_enquiry_send`;
waiting list → new `site_waitlist` table with `site_waitlist_join` / `site_waitlist_leave`, team view `admin_waitlist`, `admin_waitlist_remove`
(migration `20261203000021_site_waitlist.sql`).

**Admin:** Website → new "Waiting list" tab (totals, breakdowns, list, CSV export, remove). See `docs/ADMIN.md`.

**Tests:** `supabase/tests/site_waitlist_test.py` (21 checks), `website/tests/check.mjs` (30 browser checks: every page × 3 languages at 320 px,
navigation, forms against the dev database, admin-published content, maintenance mode, backend down, reduced motion, keyboard).

**Not done yet:** deployment, domain, confirmation / launch emails (needs an email service: a paid-service decision), visitor analytics
(needs a consent decision), native-speaker review of all seven translations (French, Spanish, Portuguese, German, Italian, Japanese, Arabic), lawyer-reviewed legal texts, company details in the footer,
final photos, plan text translations editable in admin, Open Graph share image, sitemap (added at launch).

## Added 5 Dec 2026
- **Prices on the Memberships page**, switched on or off in Admin → Website → Site settings ("Show membership prices"). Amounts are the
  reference prices in the shared `plans` list (never written in the website code), formatted for the page language, with a note that
  the App Store or Google Play shows the final price. An unknown period or currency is left out, not guessed.
- **Visitor numbers without cookies:** the site calls `site_visit` once per page opened: page address, site language, the website the
  visitor came from (host name only), phone / tablet / computer, and whether it was an arrival. Totals per day only: no cookie, nothing
  stored on the device, no IP address or visitor id in our tables. "Do not track" / Global Privacy Control browsers and automated
  browsers are not counted. So there are page views and arrivals, never "unique visitors". Daily ceilings stop a script filling the table.
- **"I'd like to teach" form** on the Teachers page (name, email, languages, optional experience, country, note; consent tick). It says
  clearly that it is not the application: the real one happens in the app with identity and payout checks.
- **Press and brand page** (`/press/`): short description, the name, app icon download, colours. No founder or company details.
- **Link pages** `/room/`, `/user/`, `/flick/`, `/lesson/`, `/club/` (with `?id=`): where shared links will land. Until the app is out they
  say so and offer the waiting list. Never indexed. When the app exists these pages get the "Open in TalkAmigo" button and real previews.
- **Sitemap** (`/sitemap.xml`, 15 pages x 3 languages) and a `robots.txt` that opens up only in a launch build (`PUBLIC_SITE_LIVE=true`);
  the same build drops the `noindex` header line.
- **Privacy and cookies drafts** now describe the teacher form and the visit counting.

**Backend:** migration `20261205000022_site_visits_teacher_interest.sql`: `site_visits` + `site_visit` + `admin_site_visits`;
`site_teacher_interest` + `site_teacher_interest_send` + `admin_teacher_interest` / `_set` / `_remove`. Setting `show_prices` in `site_settings`.

**Admin:** Website → "Teacher interest" tab (list, status New / Contacted / Closed, remove; audit log) and "Visitors" tab (totals, per day,
pages, arrival sites, language, screen; refreshes by itself). Waiting list refreshes by itself every 30 seconds.

**Tests:** `supabase/tests/site_visits_teacher_test.py` (35), `website/tests/check.mjs` (47), `admin/tests/e2e.mjs` (31).

**Share image:** founder chose the red one (5 Dec). One per language (`public/img/share-<lang>.jpg`, made by `tools/share-image.cjs`).

**Still not done:** domain, emails to the waiting list,
native-speaker review of all seven translations (French, Spanish, Portuguese, German, Italian, Japanese, Arabic), lawyer-reviewed legal texts, company details, final photos.

## Site languages (5 Dec 2026)
The site is written in the app's eight languages: English at `/`, then `/fr/`, `/es/`, `/pt/`, `/de/`, `/it/`, `/ja/`, `/ar/` (right to left).
Each has its own phone screens (`public/screens/<code>/`, example content from `tools/screens/<code>.json`) and share image (`public/img/share-<code>.jpg`).
Portuguese uses the app's Brazilian wording. The translations were written without a native speaker and each file says so at the top; the translators' notes on uncertain wordings are in the session report of that day. The waiting list's "I'm learning" list holds the app's 50 languages (`src/data/languages.ts`).
