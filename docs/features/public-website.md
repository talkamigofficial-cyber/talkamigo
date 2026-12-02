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
(needs a consent decision), native-speaker review of French and Spanish, lawyer-reviewed legal texts, company details in the footer,
final photos, plan text translations editable in admin, Open Graph share image, sitemap (added at launch).
