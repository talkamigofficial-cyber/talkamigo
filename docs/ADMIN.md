# TalkAmigo — Admin register (rule 11, founder 2 Dec 2026)

The app and the admin website grow together. **Before** a feature is built, it gets a row here. Routine changes (prices, limits, texts, switches, approvals, banners) must never need a code change: they live in `app_config` or the admin website. The server side the admin website needs (tables, functions, audit) is built **with** the feature, even if the admin screen comes later.

## The checklist (answer each for every feature)
| # | Question | Where it lives |
|---|---|---|
| 1 | **Permissions** — who on the team can see / change / approve it? (`team`, `admin`; later finer roles) | `profiles.role`, `is_team()`, RLS |
| 2 | **Remote configuration** — which numbers, texts or switches might change? | `app_config` (every change is audited) |
| 3 | **Analytics** — which events tell us it works? | event list below (PostHog when added) |
| 4 | **Moderation** — can people post, upload or say something here? How is it reported, checked, removed? | reports + review queue |
| 5 | **Security** — what does the server enforce? (age, plan, teacher, blocks, rate limits, money rules) | RLS, `SECURITY DEFINER` functions |
| 6 | **Audit log** — which team or money actions must be traceable? | `admin_audit_log` (written by database triggers) |
| 7 | **Operations** — what does the team handle day to day? (queues, retries, refunds, support, exports) | admin website pages |

## Foundation (built 2 Dec 2026)
- `admin_audit_log`: who (person or server), what, which record, before → after, when. Written **only** by database triggers, so no app or function can skip it; nobody (not even the team) can edit or delete history. Team can read it.
- Already logged automatically: every `app_config` change · staff role, teacher status and plan changes on profiles · every cash-out and teacher payout created or changing status.
- `is_team()`: one server check for "is this person staff" used by policies and functions.

## Admin website foundation (built 2 Dec 2026) — see `docs/features/admin-foundation.md`
- `admin/` folder: private website (sign-in by email code, Overview, Users, App settings, Team & roles, Audit log).
- `staff` + `admin_roles` + `has_perm()`: finer roles (owner, admin, finance, moderator, support, editor, translator, analyst). Every new admin function starts with `perform need_perm('area.action')`.
- Build order after the foundation: 1 Money (cash-out queue, teacher payouts, Stripe balance) · 2 Users (profile view, suspend, plan/teacher changes) · 3 Teacher applications · 4 Public website + content management (pages, blog, legal, media, menus, enquiries) · 5 Plans, offers, banners shared with the app · 6 Moderation · 7 Analytics. Sections that depend on app features not on the server yet (chats, rooms, Flicks, gifts, subscriptions) get their admin page when that feature is built.

## Register of what exists today
✅ ready on the server · 🟡 partly · ❌ missing (to do, with its roadmap step)

### Accounts, sign-up, profiles (step 2)
- Permissions: team can see any profile, change role / teacher / plan (logged). Admin screen: user search, profile view, ban/suspend ❌ (step 8).
- Remote config ✅ `min_age`, `signup_reminder_hours`, `signup_reminders_on`. ❌ reminder email texts are in the function code → move to `app_config` (editable in admin).
- Analytics ❌ events: `signup_started`, `signup_step` (step name), `signup_finished`, `found_us` (source), `login` (method).
- Moderation 🟡 display-name rule (no links/emails/numbers) on the server ✅. **Profile photos go public at once with no check ❌** → automatic image check + review queue before public (brief section 8). Priority before real users.
- Security ✅ 18+, fixed country/gender/birthday, private fields hidden, unfinished accounts invisible, own-folder photos.
- Audit ✅ role/teacher/plan changes. ❌ team edits of a user's profile (when admin can edit) must call the audit.
- Operations ❌ unfinished sign-ups list, reminder log (`signup_reminders`), "resend reminder", data export / delete account requests.

### Lesson earnings & teacher payouts (step 7, fake money)
- Permissions ✅ teacher sees own; team runs `approve` / `retry` (server checks `role`).
- Remote config ✅ `teacher_share_pct`, `store_fee_pct`, `vat_pct_estimate`, `lesson_price_minor`, `teacher_earning_hold_days`, `teacher_payout_min_minor`, `earnings_currency`, `test_payments_on`. ❌ the euro-country list for the "Stripe converts" note is in the app → `app_config`.
- Analytics ❌ `lesson_sold`, `teacher_payout_sent/failed`, `stripe_details_needed`.
- Security ✅ locked payouts, one at a time, idempotent, fake sales only in test mode.
- Audit ✅ every payout created / status change; settings changes.
- Operations ❌ **Money page** (see IDEAS.md): per-teacher owed / sent / in Stripe / next payday / Stripe needs details; totals; low-balance warning; retry stuck payouts.

### Diamond cash-outs (step 6)
- Remote config ✅ `cashout_tiers`, `cashout_countries`, `cashouts_per_month`, `diamond_hold_days`, `cashout_auto_approve_minor`.
- Security ✅ locked request, hold, monthly limit, 18+, team can't approve their own, balance re-checked.
- Audit ✅ created / status changes.
- Operations ❌ approval queue page (server `approve` exists), fraud flags.

### Teacher applications (step 7)
- ❌ today the approval lives only on the phone (beta tools). Needs a server table `teacher_applications` (status, documents checked, reviewer, reason), approve / ask for more / decline actions (audited), and the admin review queue.

### Chats, rooms, Flicks, gifts (steps 3–6, not on the server yet)
- When each moves to the server: reports table + review queue, content removal (audited), user mute/ban, rate limits in `app_config`, analytics events.

### Content managed from the admin website (brief section 4) ❌
- Banners, TalkAmigo Team messages, promo screens, gift catalogue, boost prices, sounds library: tables + admin pages so none of it needs an app update.
- App texts / translations: today built into the app; later an override table so a wording fix doesn't need a release.

## Feature template (copy into each `/docs/features/*.md`)
```
### Admin check
- Permissions:
- Remote config (app_config keys):
- Analytics events:
- Moderation:
- Security (server-enforced):
- Audit log:
- Operations (admin pages / queues):
```

## Built 2 Dec 2026: Money and user management
| Area | Who (permission) | Without an app update | Measured | Moderated / reported | Audit log | Day-to-day |
|---|---|---|---|---|---|---|
| Cash-outs | see: `money.read`; approve / decline: `money.approve` (owner, admin, finance); never your own | tiers, monthly limit, hold days in `app_config` | waiting / sent / failed totals on Money | declined with a reason shown to the team | status changes + who | queue on Money → Cash-outs; "Check with Stripe" for stuck ones |
| Teacher earnings | `money.read` | share, hold, currency in `app_config` | owed / ready / sent per teacher | — | payouts logged | automatic; problems flagged per teacher |
| Suspending accounts | `users.write` or `moderation.act` | — | — | reason required, history on the user page | `user.suspended` / `user.unsuspended` | Users → person → Suspend / Lift |
| Plan / teacher by hand | `users.write` (owner, admin) | — | — | reason required | `profile.*` + reason | Users → person |
| Gifts, coin packs, plans | see `config.read`; change `config.write` (owner, admin) | everything (shared tables + `app_config`) | — (needs the app to send gifts first) | — | `gifts.*`, `coin_packs.*`, `plans.*` | Plans, gifts & coins page |
| Reports | `moderation.read` / `moderation.act` | reasons list is fixed on the server | queue size by status | the queue itself; urgent first | `report.actioned` / `report.dismissed` | Reports page → person's page to suspend |
| Website content | `website.read` / `edit` / `publish` / `translate` | all of it | — (visitor analytics not built) | — | `website.*`, `enquiry.*` | Website page: drafts, publish, versions, settings, pictures, enquiries |
| Website waiting list | `website.read` (totals); emails need `website.publish` or `support.read`; remove needs `website.publish` or `support.act` | — (form fields are fixed) | total, last 7 days, by phone / language / country / site language | consent tick required; robots trap; hourly cap; emails masked for roles without access | `waitlist.export`, `waitlist.remove` | Website → Waiting list: list, CSV export, remove on request |

## Security review, 2 Dec 2026 — see `docs/features/admin-security-review.md`
- Two-step sign-in compulsory; sensitive actions need a fresh authenticator code; security settings are owner-only (`admin_two_step_required`, `admin_recheck_seconds`).
- Every new admin function must: check its permission with `need_perm()`; if it changes money, prices, settings, plans or team access, also call `need_recent_code()`; and be covered automatically by `supabase/tests/admin_security_test.py` (it tests every function named `admin_*`).
| Website teacher interest ("I'd like to teach") | `website.read` (totals); names, emails, notes need `website.publish` or `support.read`; status and remove need `website.publish` or `support.act` | — (form fields are fixed; 100 an hour ceiling in the function) | total, not contacted, last 7 days | Remove on request (GDPR) | Functions only, no table access; consent required; same answer whether or not the email exists; honeypot | `teacher_interest.status`, `teacher_interest.remove` | Mark New / Contacted / Closed; email them when applications open |
| Website visitor numbers | `website.read` | Counting cannot be switched off from admin yet (code change) | page views, arrivals, per day / page / arrival site / language / screen | — (no personal data) | Totals only: no cookie, no IP, no visitor id; odd input ignored; daily ceilings (200,000 views, 4,000 rows) | — (nothing to act on) | Read in Website → Visitors |
| Website prices | `website.publish` (Site settings) | `show_prices` in site settings; amounts in `plans` (Plans, gifts & coins) | — | — | Only reference prices already public in `plans` are shown | `website.settings` | Switch on/off; change amounts in Plans |

