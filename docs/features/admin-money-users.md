# Admin website: Money and user management (2 Dec 2026)

**What it does**
- **Money** (needs `money.read`): Coins and Diamonds held by members, TalkAmigo's Stripe balance, what we owe (cash-outs waiting, teacher earnings), lesson sales (today / 7 days / all time, teachers' share, our share), money already sent; cash-out queue with safety checks; teacher earnings and payouts; latest 100 lesson sales.
- **Cash-out decisions** (needs `money.approve`): Approve (sends through Stripe, one approval only, never your own), Decline with a reason (Diamonds returned once), Check with Stripe for one stuck in "being sent".
- **Users**: search, open a person: account, profile (age, never the birthday), languages, money (only for roles with `money.read`), suspensions, every team action on the account.
- **User actions**: suspend / lift (owner, admin, moderator), change plan and teacher status (owner, admin). All need a reason and are in the audit log.

**Where the rules live**: `supabase/migrations/20261202000016_admin_money_users.sql`, `supabase/functions/payouts/index.ts` (team actions). Pages: `admin/src/pages/Money.tsx`, `UserDetail.tsx`.

**Tests**: `supabase/tests/admin_money_users_test.py` (70 checks), `money_test.py` (15), `admin/tests/live2.mjs` (13 browser checks against the real dev backend, incl. the real Stripe balance).

**Not done yet**: refunds of lesson purchases from the admin site, manual Coin/Diamond adjustments, CSV export, store revenue (needs RevenueCat), per-user teacher-earnings currency on the user page (shown in euros).
