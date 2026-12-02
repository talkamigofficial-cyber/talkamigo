# Admin website: catalogue, reports, website content (2 Dec 2026)

**Plans, gifts & coins** (`config.read` to see, `config.write` to change): gifts (name, emoji, price in coins as a multiple of 4, category, seasonal dates, on/off), coin packs (store product id, coins, reference price), plans (name, benefit lines, reference prices). Shared tables read by the app and the website.

**Reports** (`moderation.read` / `moderation.act`): queue of what people report, urgent first, link to both accounts, other reports about the same person, decision with a written reason. The real app does not send reports yet; `report_create()` is ready for it.

**Website** (`website.read` / `.edit` / `.publish` / `.translate`): pages, news posts, legal texts, banners in any language; sections (big heading, text, picture, feature list, plans from the shared list, questions and answers, call to action); search-engine title, description and sharing picture; preview; save draft, publish, take offline, publish at a set time; version history with restore; site settings (maintenance mode, colour, tagline, menu, footer, languages, contact email); pictures (upload, copy address, remove); contact-form enquiries.

**Rules live in** `supabase/migrations/20261202000017_catalogue_reports_website.sql`. Pages: `admin/src/pages/Catalogue.tsx`, `Reports.tsx`, `Website.tsx`.

**Tests:** `supabase/tests/admin_catalogue_site_test.py` (56 checks), `admin/tests/live3.mjs` (15 browser checks on the real dev backend).

**Still needs development:** the public website itself (reads `site_public()`), drag-and-drop ordering, typography choices, visitor/conversion analytics, website-only roles beyond editor/translator, sending replies to enquiries from the site, the app reading the catalogue and sending reports.

## Analytics page (same day)
`admin_analytics()` (`analytics.read`): sign-up steps and where people stop, new accounts per day (14 days), countries, languages, plans, sign-in methods, signed in during the last 7 / 30 days. Counts only; team accounts are left out. Migration `20261202000018_admin_analytics.sql`, page `admin/src/pages/Analytics.tsx`, checked by `admin/tests/live.mjs`.

Known old test: `supabase/tests/profiles_photos_test.py` no longer runs (it calls `complete_signup` with the old 5 values and deletes storage rows directly, which Supabase now blocks). It was already stale before this work.
