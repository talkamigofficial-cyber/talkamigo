// Teacher & creator payouts with Stripe Connect (Express). TEST MODE until the company's live account exists.
// Called by the app with the person's login (Authorization: Bearer <their access token>). Actions (POST JSON):
//   {action:"onboard"}            → creates their Stripe Express account if needed, returns Stripe's hosted page URL
//   {action:"status"}             → refreshes and returns their payout account status
//   {action:"cashout", diamonds}  → checks every rule, locks the Diamonds, files the cash-out for the team's review
//   {action:"approve", id}        → TEAM ONLY: sends the money (Stripe transfer, idempotent)
// GET ?back=1 is the page Stripe returns to ("You can go back to TalkAmigo").
// Secrets: STRIPE_SECRET_KEY (founder adds it). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are automatic.
const env = (k: string) => Deno.env.get(k) ?? '';
const SB = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY'), STRIPE = env('STRIPE_SECRET_KEY');
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(SB + path, { ...init, headers: { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
  const t = await r.text(); if (!r.ok) throw new Error('db ' + r.status + ' ' + t.slice(0, 200)); return t ? JSON.parse(t) : null;
};
const cfg = async (k: string) => ((await db('/rest/v1/app_config?key=eq.' + k + '&select=value'))[0] || {}).value;
const stripe = async (path: string, params: Record<string, string> = {}, method = 'POST', idem?: string) => {
  const r = await fetch('https://api.stripe.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/x-www-form-urlencoded', ...(idem ? { 'Idempotency-Key': idem } : {}) }, body: method === 'GET' ? undefined : new URLSearchParams(params) });
  const j = await r.json(); if (!r.ok) throw new Error('stripe: ' + (j.error?.message || r.status)); return j;
};
const stripe2 = async (path: string, body?: unknown, method = 'POST', idem?: string) => {
  const r = await fetch('https://api.stripe.com/v2' + path, { method, headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/json', 'Stripe-Version': '2025-11-17.preview', ...(idem ? { 'Idempotency-Key': idem } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error('stripe: ' + (j.error?.message || r.status)); return j;
};
// Stripe Accounts v2: is this recipient account able to receive transfers / be paid out?
const v2Status = async (id: string) => {
  const a = await stripe2('/core/accounts/' + id + '?include=configuration.recipient&include=requirements', undefined, 'GET');
  const sb = a.configuration?.recipient?.capabilities?.stripe_balance || {};
  const ready = sb.stripe_transfers?.status === 'active';
  const due = (a.requirements?.entries || []).filter((e: { minimum_deadline?: { status?: string } }) => ['currently_due', 'past_due'].includes(e.minimum_deadline?.status || '')).length;
  return { payouts_enabled: ready && sb.payouts?.status === 'active', details_submitted: ready || due === 0 };
};
const DESC = 'I teach languages and host conversation rooms on TalkAmigo, a language-exchange app. Learners book my lessons and send gifts inside the app, and TalkAmigo pays my earnings out to me.';
const CUR: Record<string, string> = { GB: 'gbp', CH: 'chf' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const url = new URL(req.url);
  if (req.method === 'GET') {
    // Stripe sends people back here when they finish (or leave) the setup. If the app gave its own address, jump back
    // into the app (the secure window closes by itself); otherwise show a short note.
    const to = url.searchParams.get('to') || '';
    if (/^(exps?|talkamigo):\/\//.test(to)) return new Response(null, { status: 302, headers: { Location: to } });
    return new Response('All set. You can close this window and go back to TalkAmigo.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  if (!STRIPE) return json({ error: 'not_configured' }, 503);
  // who is asking (their login token)
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const ur = await fetch(SB + '/auth/v1/user', { headers: { apikey: SRK, Authorization: 'Bearer ' + tok } });
  if (!ur.ok) return json({ error: 'not_signed_in' }, 401);
  const user = await ur.json(), uid = user.id as string;
  const body = await req.json().catch(() => ({}));
  try {
    const prof = (await db('/rest/v1/profiles?id=eq.' + uid + '&select=country_code,role,display_name'))[0];
    if (!prof) return json({ error: 'no_profile' }, 400);
    let acct = (await db('/rest/v1/payout_accounts?user_id=eq.' + uid + '&select=*'))[0];

    if (body.action === 'onboard') {
      const countries: string[] = (await cfg('cashout_countries')) || [];
      if (!countries.includes(prof.country_code)) return json({ error: 'country_not_supported' }, 400);
      if (!acct) {
        // Stripe Accounts v2: an Express "recipient" account (Stripe collects ID & bank details on its own page)
        // pre-fill everything TalkAmigo already knows (email, birthday, country, what they do); Stripe asks only for the rest
        const bd = (await db('/rest/v1/profile_private?id=eq.' + uid + '&select=birthdate'))[0]?.birthdate as string | undefined;
        const [y, m, d] = (bd || '').split('-').map(Number);
        const a = await stripe2('/core/accounts', { contact_email: user.email || undefined, display_name: prof.display_name, dashboard: 'express',
          identity: { country: prof.country_code.toLowerCase(), entity_type: 'individual',
            individual: { ...(user.email ? { email: user.email } : {}), ...(y ? { date_of_birth: { day: d, month: m, year: y } } : {}) } },
          configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
          defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' }, profile: { product_description: DESC } }, metadata: { talkamigo_user: uid } }, 'POST', 'acct-v2c-' + uid);
        await stripe('/accounts/' + a.id, { 'business_profile[mcc]': '8299', 'business_profile[name]': prof.display_name || '' }).catch(() => {});
        acct = (await db('/rest/v1/payout_accounts', { method: 'POST', body: JSON.stringify({ user_id: uid, stripe_account_id: a.id, country: prof.country_code }) }))[0];
      }
      const appBack = typeof body.back === 'string' && /^(exps?|talkamigo):\/\//.test(body.back) ? body.back : '';
      const back = SB + '/functions/v1/payouts?back=1' + (appBack ? '&to=' + encodeURIComponent(appBack) : '');
      const link = await stripe2('/core/account_links', { account: acct.stripe_account_id, use_case: { type: 'account_onboarding', account_onboarding: { configurations: ['recipient'], refresh_url: back, return_url: back } } });
      return json({ url: link.url });
    }

    if (body.action === 'status') {
      if (!acct) return json({ account: null });
      const st = await v2Status(acct.stripe_account_id);
      acct = (await db('/rest/v1/payout_accounts?user_id=eq.' + uid, { method: 'PATCH', body: JSON.stringify({ ...st, updated_at: new Date().toISOString() }) }))[0];
      return json({ account: { payouts_enabled: acct.payouts_enabled, details_submitted: acct.details_submitted, country: acct.country } });
    }

    if (body.action === 'cashout') {
      const want = Math.floor(Number(body.diamonds) || 0);
      const birth = (await db('/rest/v1/profile_private?id=eq.' + uid + '&select=birthdate'))[0];
      const age = birth ? Math.floor((Date.now() - Date.parse(birth.birthdate)) / 31557600000) : 0;
      if (age < 18) return json({ error: 'under_age' }, 400);
      if (!acct || !acct.payouts_enabled) return json({ error: 'payout_account_not_ready' }, 400);
      const cur = CUR[acct.country] || 'eur';
      const tiers: [number, number][] = ((await cfg('cashout_tiers')) || {})[cur] || [];
      const tier = tiers.find((t) => t[0] === want);
      if (!tier) return json({ error: 'bad_tier' }, 400);
      const since = new Date(); since.setUTCDate(1); since.setUTCHours(0, 0, 0, 0);
      const done = await db('/rest/v1/cash_outs?user_id=eq.' + uid + '&status=neq.cancelled&status=neq.failed&created_at=gte.' + since.toISOString() + '&select=id');
      if (done.length >= Number((await cfg('cashouts_per_month')) || 2)) return json({ error: 'monthly_limit' }, 400);
      const rows = await db('/rest/v1/currency_transactions?user_id=eq.' + uid + '&currency=eq.diamonds&select=amount,available_at');
      const now = Date.now(); const avail = rows.reduce((s: number, r: { amount: number; available_at: string }) => s + (r.amount < 0 || Date.parse(r.available_at) <= now ? r.amount : 0), 0);
      if (avail < want) return json({ error: 'not_enough_available', available: avail }, 400);
      const co = (await db('/rest/v1/cash_outs', { method: 'POST', body: JSON.stringify({ user_id: uid, diamonds: want, amount_minor: tier[1] * 1, currency: cur, status: 'review' }) }))[0];
      await db('/rest/v1/currency_transactions', { method: 'POST', body: JSON.stringify({ user_id: uid, currency: 'diamonds', amount: -want, kind: 'cashout', ref: co.id, idempotency_key: 'cashout:' + co.id }) });
      return json({ cash_out: { id: co.id, status: co.status, amount_minor: co.amount_minor, currency: co.currency } });
    }

    if (body.action === 'approve') {
      if (!['team', 'admin'].includes(prof.role)) return json({ error: 'team_only' }, 403);
      const co = (await db('/rest/v1/cash_outs?id=eq.' + body.id + '&select=*'))[0];
      if (!co || co.status !== 'review') return json({ error: 'not_in_review' }, 400);
      const pa = (await db('/rest/v1/payout_accounts?user_id=eq.' + co.user_id + '&select=*'))[0];
      try {
        const tr = await stripe('/transfers', { amount: String(co.amount_minor), currency: co.currency, destination: pa.stripe_account_id, 'metadata[cash_out]': co.id }, 'POST', 'transfer-' + co.id);
        await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'sent', stripe_transfer_id: tr.id, updated_at: new Date().toISOString() }) });
        return json({ ok: true, transfer: tr.id });
      } catch (e) {
        await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'failed', failure: String((e as Error).message).slice(0, 200), updated_at: new Date().toISOString() }) });
        await db('/rest/v1/currency_transactions', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: co.user_id, currency: 'diamonds', amount: co.diamonds, kind: 'cashout_return', ref: co.id, idempotency_key: 'cashout_return:' + co.id }) });
        return json({ error: (e as Error).message }, 502);
      }
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (e) { console.error('payouts', (e as Error).message); return json({ error: (e as Error).message }, 500); }
});
