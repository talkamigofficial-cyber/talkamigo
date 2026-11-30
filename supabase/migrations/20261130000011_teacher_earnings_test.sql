-- Teacher earnings from paid lessons (30 Nov 2026). Founder: "we do tests with fake money first".
-- Real flow later: Apple/Google purchase → lesson_purchases (store='apple'/'google', checked by RevenueCat webhook).
-- Test flow now: simulate_lesson_sale() (only while test_payments_on) → same tables, store='test'.
-- Teacher share (founder, 30 Nov): 70% of what's left after the store fee and VAT. All values in app_config.

insert into public.app_config (key, value) values
  ('teacher_share_pct',            '70'),
  ('store_fee_pct',                '15'),
  ('vat_pct_estimate',             '20'),
  ('lesson_price_minor',           '99'),
  ('teacher_earning_hold_days',    '0'),      -- test: 0. Live: hold for store refunds (e.g. 14)
  ('teacher_payout_min_minor',     '1'),      -- smallest payout in cents/pence (test: 1; live: e.g. 100)
  ('test_payments_on',             'true')    -- switch OFF before real money
on conflict (key) do nothing;

create table if not exists public.lesson_purchases (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid references public.profiles(id) on delete set null,   -- null = simulated student
  teacher_id    uuid not null references public.profiles(id) on delete restrict,
  lesson_ref    text,
  store         text not null check (store in ('test','apple','google')),
  store_txn_id  text not null unique,                                     -- Apple/Google transaction id (no double credit)
  price_minor   bigint not null, currency text not null,
  teacher_minor bigint not null, platform_minor bigint not null,
  status        text not null default 'paid' check (status in ('paid','refunded')),
  created_at    timestamptz not null default now()
);
alter table public.lesson_purchases enable row level security;
drop policy if exists "teachers see their sales, students their purchases" on public.lesson_purchases;
create policy "teachers see their sales, students their purchases" on public.lesson_purchases for select to authenticated
  using (teacher_id = auth.uid() or student_id = auth.uid());
grant select on public.lesson_purchases to authenticated;

-- the teacher's money ledger (minor units: cents / pence). Balance = sum of rows.
create table if not exists public.teacher_earnings (
  id              bigint generated always as identity primary key,
  teacher_id      uuid not null references public.profiles(id) on delete restrict,
  amount_minor    bigint not null check (amount_minor <> 0),
  currency        text not null,
  kind            text not null check (kind in ('lesson','payout','payout_return','refund','admin_adjust')),
  ref             text,
  available_at    timestamptz not null default now(),
  idempotency_key text unique,
  created_at      timestamptz not null default now()
);
create index if not exists teacher_earnings_t on public.teacher_earnings (teacher_id);
alter table public.teacher_earnings enable row level security;
drop policy if exists "teachers read their own earnings" on public.teacher_earnings;
create policy "teachers read their own earnings" on public.teacher_earnings for select to authenticated using (teacher_id = auth.uid());
grant select on public.teacher_earnings to authenticated;

create table if not exists public.teacher_payouts (
  id                 uuid primary key default gen_random_uuid(),
  teacher_id         uuid not null references public.profiles(id) on delete restrict,
  amount_minor       bigint not null check (amount_minor > 0),
  currency           text not null,
  status             text not null default 'sending' check (status in ('sending','sent','paid','payout_failed','failed')),
  stripe_transfer_id text, failure text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.teacher_payouts enable row level security;
drop policy if exists "teachers read their own payouts" on public.teacher_payouts;
create policy "teachers read their own payouts" on public.teacher_payouts for select to authenticated using (teacher_id = auth.uid());
grant select on public.teacher_payouts to authenticated;

create or replace function public.earn_currency(p_uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case coalesce((select country from payout_accounts where user_id = p_uid), (select country_code from profiles where id = p_uid))
    when 'GB' then 'gbp' when 'CH' then 'chf' else 'eur' end
$$;
revoke all on function public.earn_currency(uuid) from public, anon, authenticated;

-- TEST ONLY: a pretend student buys one of your lessons
create or replace function public.simulate_lesson_sale(p_lesson text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur text; price bigint; net numeric; teach bigint; pid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not coalesce((cfg('test_payments_on'))::boolean, false) then raise exception 'test_payments_off'; end if;
  if not exists (select 1 from profiles where id = uid and signup_done) then raise exception 'no_profile'; end if;
  if (select count(*) from lesson_purchases where teacher_id = uid and store = 'test' and created_at > now() - interval '1 hour') >= 30 then raise exception 'too_many'; end if;
  cur := earn_currency(uid); price := (cfg('lesson_price_minor'))::bigint;
  net := price / (1 + (cfg('vat_pct_estimate'))::numeric / 100) * (1 - (cfg('store_fee_pct'))::numeric / 100);
  teach := floor(net * (cfg('teacher_share_pct'))::numeric / 100);
  insert into lesson_purchases (student_id, teacher_id, lesson_ref, store, store_txn_id, price_minor, currency, teacher_minor, platform_minor)
    values (null, uid, coalesce(p_lesson, 'test lesson'), 'test', 'test-' || gen_random_uuid(), price, cur, teach, floor(net) - teach)
    returning id into pid;
  insert into teacher_earnings (teacher_id, amount_minor, currency, kind, ref, available_at, idempotency_key)
    values (uid, teach, cur, 'lesson', pid::text, now() + make_interval(days => (cfg('teacher_earning_hold_days'))::int), 'lesson:' || pid);
  return jsonb_build_object('price_minor', price, 'teacher_minor', teach, 'platform_minor', floor(net) - teach, 'currency', cur);
end $$;
revoke all on function public.simulate_lesson_sale(text) from public, anon; grant execute on function public.simulate_lesson_sale(text) to authenticated;

-- your earnings at a glance
create or replace function public.my_earnings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'currency', earn_currency(auth.uid()),
    'available', coalesce((select sum(amount_minor) from teacher_earnings where teacher_id = auth.uid() and (amount_minor < 0 or available_at <= now())), 0),
    'pending',   coalesce((select sum(amount_minor) from teacher_earnings where teacher_id = auth.uid() and amount_minor > 0 and available_at > now()), 0),
    'sold',      (select count(*) from lesson_purchases where teacher_id = auth.uid() and status = 'paid'),
    'paid_out',  coalesce((select sum(amount_minor) from teacher_payouts where teacher_id = auth.uid() and status in ('sent','paid')), 0),
    'test',      coalesce((cfg('test_payments_on'))::boolean, false),
    'min',       (cfg('teacher_payout_min_minor'))::bigint,
    'payouts',   coalesce((select jsonb_agg(jsonb_build_object('amount', amount_minor, 'currency', currency, 'status', status, 'at', created_at) order by created_at desc)
                           from (select * from teacher_payouts where teacher_id = auth.uid() order by created_at desc limit 5) x), '[]'::jsonb))
$$;
revoke all on function public.my_earnings() from public, anon; grant execute on function public.my_earnings() to authenticated;

-- server only: lock, take everything available, open a payout (then the function sends the Stripe transfer)
create or replace function public.start_teacher_payout(p_uid uuid) returns public.teacher_payouts
language plpgsql security definer set search_path = public as $$
declare pa payout_accounts; amt bigint; cur text; tp teacher_payouts;
begin
  perform pg_advisory_xact_lock(hashtext('tpayout:' || p_uid::text));
  select * into pa from payout_accounts where user_id = p_uid;
  if pa is null or not pa.payouts_enabled then raise exception 'payout_account_not_ready'; end if;
  if exists (select 1 from teacher_payouts where teacher_id = p_uid and status = 'sending') then raise exception 'payout_in_progress'; end if;
  cur := earn_currency(p_uid);
  select coalesce(sum(amount_minor), 0) into amt from teacher_earnings where teacher_id = p_uid and currency = cur and (amount_minor < 0 or available_at <= now());
  if amt < (cfg('teacher_payout_min_minor'))::bigint then raise exception 'nothing_to_pay'; end if;
  insert into teacher_payouts (teacher_id, amount_minor, currency) values (p_uid, amt, cur) returning * into tp;
  insert into teacher_earnings (teacher_id, amount_minor, currency, kind, ref, idempotency_key) values (p_uid, -amt, cur, 'payout', tp.id::text, 'payout:' || tp.id);
  return tp;
end $$;
revoke all on function public.start_teacher_payout(uuid) from public, anon, authenticated;
grant execute on function public.start_teacher_payout(uuid) to service_role;
grant execute on function public.earn_currency(uuid) to service_role;

-- teachers with money ready (for the daily automatic run)
create or replace function public.teachers_to_pay() returns setof uuid
language sql stable security definer set search_path = public as $$
  select pa.user_id from payout_accounts pa where pa.payouts_enabled
    and not exists (select 1 from teacher_payouts t where t.teacher_id = pa.user_id and t.status = 'sending')
    and (select coalesce(sum(amount_minor),0) from teacher_earnings e where e.teacher_id = pa.user_id and (e.amount_minor < 0 or e.available_at <= now())) >= (cfg('teacher_payout_min_minor'))::bigint
$$;
revoke all on function public.teachers_to_pay() from public, anon, authenticated;
grant execute on function public.teachers_to_pay() to service_role;
