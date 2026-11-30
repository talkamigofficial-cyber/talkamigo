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
