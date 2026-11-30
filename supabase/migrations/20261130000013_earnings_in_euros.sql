-- Founder, 30 Nov 2026: TalkAmigo's Stripe account is French (euros), so teacher earnings and cash-outs are paid in euros.
-- Stripe converts to the teacher's bank currency (pounds, francs…) when it pays them.
insert into public.app_config (key, value) values ('earnings_currency', '"eur"') on conflict (key) do nothing;

create or replace function public.earn_currency(p_uid uuid) returns text
language sql stable security definer set search_path = public as $$ select coalesce(cfg('earnings_currency') #>> '{}', 'eur') $$;
revoke all on function public.earn_currency(uuid) from public, anon, authenticated;
grant execute on function public.earn_currency(uuid) to service_role;

-- test data only (fake money): earlier test sales were recorded in pounds
update public.teacher_earnings set currency = 'eur' where currency <> 'eur' and exists (select 1 from lesson_purchases p where p.id::text = teacher_earnings.ref and p.store = 'test');
update public.teacher_earnings e set currency = 'eur' where e.currency <> 'eur' and e.kind in ('payout','payout_return') and exists (select 1 from teacher_payouts t where t.id::text = e.ref and t.status = 'failed');
update public.teacher_payouts set currency = 'eur' where currency <> 'eur' and status = 'failed';
update public.lesson_purchases set currency = 'eur' where store = 'test' and currency <> 'eur';

-- cash-outs (Diamonds) are sent in euros too; the euro tiers apply to everyone
create or replace function public.request_cashout(p_uid uuid, p_diamonds bigint)
returns public.cash_outs
language plpgsql security definer set search_path = public as $$
declare pa payout_accounts; cur text; tier jsonb; n int; avail bigint; yrs int; co cash_outs; bd date;
begin
  perform pg_advisory_xact_lock(hashtext('cashout:' || p_uid::text));
  select birthdate into bd from profile_private where id = p_uid;
  yrs := extract(year from age(current_date, bd));
  if bd is null or yrs < (cfg('min_age'))::int then raise exception 'under_age'; end if;
  select * into pa from payout_accounts where user_id = p_uid;
  if pa is null or not pa.payouts_enabled then raise exception 'payout_account_not_ready'; end if;
  if not (cfg('cashout_countries') ? pa.country) then raise exception 'country_not_supported'; end if;
  cur := earn_currency(p_uid);
  select t into tier from jsonb_array_elements(cfg('cashout_tiers') -> cur) t where (t ->> 0)::bigint = p_diamonds;
  if tier is null then raise exception 'bad_tier'; end if;
  select count(*) into n from cash_outs where user_id = p_uid and status not in ('cancelled','failed')
    and created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  if n >= (cfg('cashouts_per_month'))::int then raise exception 'monthly_limit'; end if;
  select coalesce(sum(amount), 0) into avail from currency_transactions
    where user_id = p_uid and currency = 'diamonds' and (amount < 0 or available_at <= now());
  if avail < p_diamonds then raise exception 'not_enough_available'; end if;
  insert into cash_outs (user_id, diamonds, amount_minor, currency, status)
    values (p_uid, p_diamonds, (tier ->> 1)::bigint, cur, 'review') returning * into co;
  insert into currency_transactions (user_id, currency, amount, kind, ref, idempotency_key)
    values (p_uid, 'diamonds', -p_diamonds, 'cashout', co.id::text, 'cashout:' || co.id);
  return co;
end $$;
revoke all on function public.request_cashout(uuid, bigint) from public, anon, authenticated;
grant execute on function public.request_cashout(uuid, bigint) to service_role;
