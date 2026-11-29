-- Money (roadmap: ledger + Stripe Connect payouts), 29 Nov 2026 — TEST MODE first.
-- Rules from the brief (section 7b): our own ledger is the truth; balances are always calculated from it; every money
-- event has an idempotency key; Diamonds wait a hold before they can be cashed out; refunds/failed payouts give them back.

-- the ledger: one row per money event (never edited, never deleted by people)
create table if not exists public.currency_transactions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  currency        text not null check (currency in ('coins','diamonds')),
  amount          bigint not null check (amount <> 0),           -- + received, − spent / locked
  kind            text not null check (kind in ('purchase','gift_sent','gift_received','diamond_to_coin','cashout','cashout_return','refund_clawback','admin_adjust','reward')),
  available_at    timestamptz not null default now(),            -- Diamonds from gifts: now() + hold
  ref             text,                                          -- e.g. the cash-out id
  idempotency_key text unique,
  created_at      timestamptz not null default now()
);
create index if not exists currency_tx_user on public.currency_transactions (user_id, currency);
alter table public.currency_transactions enable row level security;
drop policy if exists "people read their own ledger" on public.currency_transactions;
create policy "people read their own ledger" on public.currency_transactions for select to authenticated using (user_id = auth.uid());
grant select on public.currency_transactions to authenticated;

-- balances, always from the ledger
create or replace function public.my_balances() returns table (coins bigint, diamonds bigint, diamonds_available bigint, diamonds_pending bigint)
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount) filter (where currency='coins'),0),
         coalesce(sum(amount) filter (where currency='diamonds'),0),
         coalesce(sum(amount) filter (where currency='diamonds' and (amount < 0 or available_at <= now())),0),
         coalesce(sum(amount) filter (where currency='diamonds' and amount > 0 and available_at > now()),0)
  from currency_transactions where user_id = auth.uid()
$$;
revoke all on function public.my_balances() from public, anon; grant execute on function public.my_balances() to authenticated;

-- Stripe Connect payout accounts (one per person)
create table if not exists public.payout_accounts (
  user_id           uuid primary key references public.profiles(id) on delete cascade,
  stripe_account_id text not null unique,
  country           text,
  details_submitted boolean not null default false,
  payouts_enabled   boolean not null default false,
  updated_at        timestamptz not null default now()
);
alter table public.payout_accounts enable row level security;
drop policy if exists "people read their own payout account" on public.payout_accounts;
create policy "people read their own payout account" on public.payout_accounts for select to authenticated using (user_id = auth.uid());
grant select on public.payout_accounts to authenticated;

-- cash-outs
create table if not exists public.cash_outs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  diamonds           bigint not null check (diamonds > 0),
  amount_minor       bigint not null check (amount_minor > 0),   -- cents / pence
  currency           text not null,
  status             text not null default 'requested' check (status in ('requested','review','sent','paid','failed','cancelled')),
  stripe_transfer_id text,
  failure            text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists cash_outs_user on public.cash_outs (user_id, created_at desc);
alter table public.cash_outs enable row level security;
drop policy if exists "people read their own cash-outs" on public.cash_outs;
create policy "people read their own cash-outs" on public.cash_outs for select to authenticated using (user_id = auth.uid());
grant select on public.cash_outs to authenticated;

-- rules that can change without an app update
insert into public.app_config (key, value) values
  ('diamond_hold_days',     '14'),
  ('cashouts_per_month',    '2'),
  ('cashout_tiers',         '{"eur":[[1000,1800],[5000,9500],[10000,20000],[25000,51000]],"gbp":[[1000,1600],[5000,8200],[10000,17500],[25000,44500]],"chf":[[1000,1700],[5000,9000],[10000,19000],[25000,48500]]}'),
  ('cashout_countries',     '["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","IS","LI","NO","GB","CH"]'),
  ('cashout_auto_approve_minor', '0')       -- 0 = every cash-out goes to the team's review queue first (test phase)
on conflict (key) do nothing;
