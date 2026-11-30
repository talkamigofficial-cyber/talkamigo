# Payouts with Stripe Connect (TEST MODE) — 29 Nov 2026

## What exists
- **Ledger** `currency_transactions` (coins & Diamonds, one row per money event, idempotency key, `available_at` for the 14-day hold). Balances come only from it (`my_balances()`).
- **Payout accounts** `payout_accounts` (one Stripe Express account per person, payouts_enabled / details_submitted).
- **Cash-outs** `cash_outs` (requested → review → sent → paid / failed).
- **app_config**: `diamond_hold_days` 14, `cashouts_per_month` 2, `cashout_tiers` (EUR/GBP/CHF), `cashout_countries` (EU/EEA, UK, CH), `cashout_auto_approve_minor` 0 (every cash-out goes to the team's review queue).
- **Server functions**
  - `payouts`: onboard (creates the Express account + Stripe's hosted page link), status, cashout (18+, payout account ready, valid tier, 2/month, enough Diamonds past the hold → locks them and files the cash-out for review), approve (team/admin only → Stripe transfer with idempotency key; on failure the Diamonds come back).
  - `stripe-webhook`: verified with the webhook secret; account.updated, transfer.reversed, payout.paid / payout.failed (connected accounts). Diamonds given back once on failure.
- **Stripe**: webhook endpoint for connected accounts created in the TALKAMIGO sandbox; its secret is stored only in Supabase.
- **App**: teacher sign-up "Get paid" and Wallet → Diamonds "Set up payouts with Stripe" open Stripe's page in the iPhone's secure browser; on return the status shows (ready / Stripe is checking / not finished).

## Not yet
- Diamonds aren't real yet (gifts move to the server in roadmap step 6), so the Wallet's cash-out buttons still use the phone's demo numbers.
- The team's approval button lives in the future admin site.
- Live mode: needs the company's Stripe account (country = company's country) and a live key in Supabase.

## Stripe Accounts v2 (30 Nov 2026)
- Stripe no longer allows new Express accounts with the old API for this platform: accounts are created with **Accounts v2** (`POST /v2/core/accounts`, dashboard "express", configuration "recipient" with stripe_transfers + payouts) and onboarding links with `POST /v2/core/account_links` (use case account_onboarding, configurations ["recipient"]).
- Status = the recipient capabilities (`stripe_transfers` / `payouts` active). The app asks for it when the Stripe window closes; v2 "thin" events (capability updates) can be added to the webhook later.
- Transfers still use `POST /v1/transfers` with the connected account as destination.

## Update 30 Nov 2026 — audit fixes and payout schedule
**How a teacher gets paid (target flow, money parts not live yet):**
1. A student pays for a lesson (€0.99) with **Apple / Google in-app purchase** (required by Apple for digital items). Apple/Google keep their fee (15% Small Business) + VAT and pay **TalkAmigo's company bank** about once a month.
2. Our server records the teacher's share in **our ledger** (`currency_transactions`), with a hold (refunds can come back from Apple). *The teacher share % is still an open decision (CLAUDE.md §14).*
3. Our server sends a **Stripe transfer** from TalkAmigo's Stripe balance to the teacher's Stripe account (we top up the Stripe balance from the company bank).
4. **Stripe pays the teacher's bank on the teacher's schedule**: every day, every week (Mon–Fri) or every month (1st, 15th, last day). The teacher picks it in Wallet → Payout schedule (teachers only). Server action `schedule` sets `settings.payouts.schedule` on their Stripe account and stores it in `payout_accounts.payout_interval/payout_anchor`.
Gift receivers who aren't teachers keep the existing flow: Diamonds → **Cash out** on request (min 1,000, max 2 a month, hold), reviewed by the team, then a transfer.

**Fixes from the 30 Nov audit**
- Cash-out request = one locked SQL transaction (`request_cashout`): tapping Cash out 5 times at once creates exactly 1 cash-out.
- Approval claims the cash-out first (`claim_cashout`, status `sending`): only one approval can send money; team can't approve their own; balance re-checked. Diamonds go back only when Stripe clearly refused (4xx); unknown results stay `sending` and `retry` looks the transfer up by `transfer_group`.
- Webhook: a failed bank payout no longer gives Diamonds back (the money is still in their Stripe balance); payouts are matched to the exact transfers they carried; constant-time signature check.
- Ledger and cash-outs can't be deleted with an account (`on delete restrict`).
- **To do before live money:** add a second webhook endpoint for *your account* events (`transfer.reversed`) and save its secret as `STRIPE_WEBHOOK_SECRET_PLATFORM` (the function accepts both).
- Tests: `supabase/tests/money_test.py` (14), `accounts_rls_test.py` (46).

## Update 30 Nov 2026 (later) — lesson earnings with fake money (founder: "we do tests with fake money first")
- Teacher share decided for tests: **70% of what's left after the store fee (15%) and VAT (20% estimate)**. €0.99 → €0.825 → €0.70 → **€0.49 to the teacher**, €0.21 to TalkAmigo. All in `app_config` (`teacher_share_pct`, `store_fee_pct`, `vat_pct_estimate`, `lesson_price_minor`).
- Tables: `lesson_purchases` (one row per sale; `store` = test / apple / google; unique `store_txn_id` so a purchase can't be counted twice), `teacher_earnings` (teacher's money ledger, minor units), `teacher_payouts`.
- Wallet → Diamonds tab (real accounts): **Lesson earnings** card — ready to send, on hold, lessons sold, paid out, recent payouts, **Send to my Stripe account now**. Earnings are also sent automatically every day at 05:17 UTC (job `teacher-payouts`); Stripe then pays the bank on the teacher's schedule.
- Test tools (only while `test_payments_on` = true): **Simulate a student buying my lesson** (`simulate_lesson_sale`, max 30/hour) and **Add test money to TalkAmigo's Stripe** (`test_topup`, test key only, Stripe's `tok_bypassPending` so the money is available at once).
- **Before real money:** set `test_payments_on` to false, set a real hold (`teacher_earning_hold_days`, e.g. 14 for refunds), and connect Apple/Google purchases (RevenueCat webhook → `lesson_purchases` with store = apple/google).
- Tests: `supabase/tests/earnings_test.py` (11/11).
