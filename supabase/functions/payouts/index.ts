// Teacher & creator payouts with Stripe Connect (Express). TEST MODE until the company's live account exists.
// Called by the app with the person's login (Authorization: Bearer <their access token>). Actions (POST JSON):
//   {action:"onboard"}            → creates their Stripe Express account if needed, returns Stripe's hosted page URL
//   {action:"status"}             → refreshes and returns their payout account status
//   {action:"cashout", diamonds}  → checks every rule, locks the Diamonds, files the cash-out for the team's review
//   {action:"dashboard"}          → one-time link to the teacher's own Stripe page (Express dashboard)
//   {action:"teacher_payout"}     → the teacher's ready earnings → their Stripe account (also runs daily by itself)
//   {action:"test_topup", currency} → TEST KEY ONLY: adds 50 of fake money to TalkAmigo's Stripe balance
//   {action:"schedule", interval, anchor} → daily / weekly (monday…friday) / monthly (1–31): when Stripe pays their bank
//   {action:"approve", id}        → TEAM ONLY: claims the cash-out, then sends the money (Stripe transfer, idempotent)
//   {action:"retry", id}          → TEAM ONLY: finishes a cash-out whose transfer result was unknown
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


// read something on a teacher's own Stripe account
const stripeAs = async (path: string, account: string) => {
  const r = await fetch('https://api.stripe.com/v1' + path, { headers: { Authorization: 'Bearer ' + STRIPE, 'Stripe-Account': account } });
  const j = await r.json(); if (!r.ok) throw new Error('stripe: ' + (j.error?.message || r.status)); return j;
};
// everything the Wallet shows: what Stripe still needs, money in their Stripe account, their payday, last bank payments
async function fullStatus(id: string) {
  const [a, bal, pos] = await Promise.all([stripe('/accounts/' + id, {}, 'GET'), stripeAs('/balance', id).catch(() => null), stripeAs('/payouts?limit=5', id).catch(() => null)]);
  const cur = a.default_currency || 'eur';
  const sum = (arr?: { amount: number; currency: string }[]) => (arr || []).filter((x) => x.currency === cur).reduce((t, x) => t + x.amount, 0);
  const rq = a.requirements || {}, due = [...(rq.past_due || []), ...(rq.currently_due || [])], fr = a.future_requirements || {};
  const soon = (fr.currently_due || []).length > 0 || (fr.past_due || []).length > 0;
  const sch = a.settings?.payouts?.schedule || {};
  return {
    currency: cur,
    in_stripe: bal ? sum(bal.available) + sum(bal.pending) : null,
    schedule: { interval: sch.interval || 'daily', weekly_anchor: sch.weekly_anchor || null, monthly_anchor: sch.monthly_anchor || null },
    needs_info: due.length > 0 || !!rq.disabled_reason,
    past_due: (rq.past_due || []).length > 0,
    deadline: rq.current_deadline || fr.current_deadline || null,
    needs_info_soon: soon,
    paused: !a.payouts_enabled,
    bank_payouts: (pos?.data || []).map((p: { amount: number; currency: string; status: string; arrival_date: number }) => ({ amount: p.amount, currency: p.currency, status: p.status, arrival: p.arrival_date })),
  };
}

// pay one teacher everything that's ready: lock + take (SQL), then a Stripe transfer. Same safety rules as cash-outs.
async function payTeacher(uid: string) {
  let tp;
  try { tp = await db('/rest/v1/rpc/start_teacher_payout', { method: 'POST', body: JSON.stringify({ p_uid: uid }) }); }
  catch (e) { const m = (String((e as Error).message).match(/payout_account_not_ready|payout_in_progress|nothing_to_pay/) || [])[0]; if (m) return { error: m }; throw e; }
  const pa = (await db('/rest/v1/payout_accounts?user_id=eq.' + uid + '&select=stripe_account_id'))[0];
  // a clear label in Stripe: "Lesson earnings · @william · 10 lessons · 24–30 Nov"
  const who = (await db('/rest/v1/profiles?id=eq.' + uid + '&select=username,display_name'))[0] || {};
  const prev = (await db('/rest/v1/teacher_payouts?teacher_id=eq.' + uid + '&status=in.(sent,paid)&id=neq.' + tp.id + '&order=created_at.desc&limit=1&select=created_at'))[0];
  const since = prev ? prev.created_at : '1970-01-01T00:00:00Z';
  const sales = await db('/rest/v1/teacher_earnings?teacher_id=eq.' + uid + '&kind=eq.lesson&created_at=gt.' + encodeURIComponent(since) + '&select=created_at&order=created_at.asc');
  const d = (x: string) => new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const range = sales.length ? (d(sales[0].created_at) === d(sales[sales.length - 1].created_at) ? d(sales[0].created_at) : d(sales[0].created_at) + '–' + d(sales[sales.length - 1].created_at)) : '';
  const label = ['Lesson earnings', '@' + (who.username || '?'), sales.length + (sales.length === 1 ? ' lesson' : ' lessons'), range].filter(Boolean).join(' · ');
  const r = await fetch('https://api.stripe.com/v1/transfers', { method: 'POST', headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': 'tpayout-' + tp.id },
    body: new URLSearchParams({ amount: String(tp.amount_minor), currency: tp.currency, destination: pa.stripe_account_id, transfer_group: 'tpayout_' + tp.id, description: label, 'metadata[teacher_payout]': tp.id, 'metadata[teacher]': who.display_name || '', 'metadata[username]': '@' + (who.username || ''), 'metadata[lessons]': String(sales.length), 'metadata[period]': range, 'metadata[talkamigo_user]': uid }) }).catch(() => null);
  const tr = r ? await r.json().catch(() => null) : null;
  const now = new Date().toISOString();
  if (r && r.ok && tr?.id) {
    await db('/rest/v1/teacher_payouts?id=eq.' + tp.id, { method: 'PATCH', body: JSON.stringify({ status: 'sent', stripe_transfer_id: tr.id, updated_at: now }) }).catch((e) => console.error('tpayout saved?', tp.id, (e as Error).message));
    return { ok: true, amount_minor: tp.amount_minor, currency: tp.currency, transfer: tr.id, label };
  }
  if (r && r.status >= 400 && r.status < 500) {
    await db('/rest/v1/teacher_payouts?id=eq.' + tp.id, { method: 'PATCH', body: JSON.stringify({ status: 'failed', failure: String(tr?.error?.message || r.status).slice(0, 200), updated_at: now }) });
    await db('/rest/v1/teacher_earnings?on_conflict=idempotency_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ teacher_id: uid, amount_minor: tp.amount_minor, currency: tp.currency, kind: 'payout_return', ref: tp.id, idempotency_key: 'payout_return:' + tp.id }) });
    return { error: /insufficient/i.test(tr?.error?.message || '') ? 'platform_balance_low' : 'transfer_refused', detail: tr?.error?.message };
  }
  return { error: 'unknown_result', payout: tp.id };
}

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
  // daily automatic run (scheduler, with the cron secret): pay every teacher whose money is ready
  if (req.headers.get('x-cron-secret') && req.headers.get('x-cron-secret') === env('CRON_SECRET')) {
    const cb = await req.clone().json().catch(() => ({}));
    if (cb.action === 'diag') {   // server-only check: TalkAmigo's Stripe balance by currency (no personal data)
      const bal = await stripe('/balance', {}, 'GET'); const acc = await stripe('/account', {}, 'GET');
      const one = cb.account ? await fullStatus(String(cb.account)).catch((e) => ({ error: (e as Error).message })) : null;
      const link = cb.account && cb.link ? await stripe('/accounts/' + cb.account + '/login_links', {}).then((l) => !!l.url).catch((e) => (e as Error).message) : null;
      return json({ country: acc.country, default_currency: acc.default_currency, available: bal.available, account: one, login_link_ok: link });
    }
    const ids: string[] = await db('/rest/v1/rpc/teachers_to_pay', { method: 'POST', body: '{}' });
    const out = []; for (const id of ids || []) out.push(await payTeacher(id).catch((e) => ({ error: (e as Error).message })));
    return json({ teachers: (ids || []).length, results: out });
  }
  // who is asking (their login token)
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const ur = await fetch(SB + '/auth/v1/user', { headers: { apikey: SRK, Authorization: 'Bearer ' + tok } });
  if (!ur.ok) return json({ error: 'not_signed_in' }, 401);
  const user = await ur.json(), uid = user.id as string;
  const body = await req.json().catch(() => ({}));
  try {
    const prof = (await db('/rest/v1/profiles?id=eq.' + uid + '&select=country_code,role,display_name'))[0];
    // team actions (admin website): checked against the staff list and the role's permissions, not the app profile
    const TEAM_ACTIONS = ['approve', 'retry', 'balance'];
    const aal = (() => { try { return JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal; } catch { return 'aal1'; } })();
    const allowed = async (perm: string) => {   // the permission, and the second sign-in step when this person has to use it
      if ((await db('/rest/v1/rpc/uid_has_perm', { method: 'POST', body: JSON.stringify({ p_uid: uid, p_perm: perm }) })) !== true) return false;
      return aal === 'aal2' || (await db('/rest/v1/rpc/uid_needs_two_step', { method: 'POST', body: JSON.stringify({ p_uid: uid }) })) !== true;
    };
    // sending money also needs an authenticator code typed in the last few minutes (asked with the person's own login token)
    const fresh = async () => (await fetch(SB + '/rest/v1/rpc/two_step_fresh', { method: 'POST', headers: { apikey: SRK, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' }).then((r) => r.json()).catch(() => false)) === true;
    if (!prof && !TEAM_ACTIONS.includes(body.action)) return json({ error: 'no_profile' }, 400);
    if (body.action === 'balance') {   // TalkAmigo's own Stripe balance (no personal data)
      if (!(await allowed('money.read'))) return json({ error: 'team_only' }, 403);
      const bal = await stripe('/balance', {}, 'GET');
      const pick = (l: { amount: number; currency: string }[]) => (l || []).map((x) => ({ amount: x.amount, currency: x.currency }));
      return json({ available: pick(bal.available), pending: pick(bal.pending), livemode: !!bal.livemode });
    }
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
        await stripe('/accounts/' + a.id, { 'business_profile[mcc]': '8299', 'business_profile[name]': prof.display_name || '', 'settings[payouts][schedule][interval]': 'daily', 'settings[payouts][schedule][delay_days]': 'minimum' }).catch(() => {});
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
      const full = await fullStatus(acct.stripe_account_id).catch((e) => ({ error: (e as Error).message }));
      return json({ account: { payouts_enabled: acct.payouts_enabled, details_submitted: acct.details_submitted, country: acct.country, ...full } });
    }

    if (body.action === 'cashout') {
      // every rule is checked inside one locked database transaction (no double-spend when tapped several times)
      const want = Math.floor(Number(body.diamonds) || 0);
      try {
        const co = await db('/rest/v1/rpc/request_cashout', { method: 'POST', body: JSON.stringify({ p_uid: uid, p_diamonds: want }) });
        return json({ cash_out: { id: co.id, status: co.status, amount_minor: co.amount_minor, currency: co.currency } });
      } catch (e) {
        const m = (String((e as Error).message).match(/under_age|payout_account_not_ready|country_not_supported|bad_tier|monthly_limit|not_enough_available/) || [])[0];
        if (m) return json({ error: m }, 400);
        throw e;
      }
    }

    if (body.action === 'dashboard') {
      // "Open my Stripe": a one-time link to their own Stripe page (payouts, bank details, payday, tax documents)
      if (!acct) return json({ error: 'payout_account_not_ready' }, 400);
      const l = await stripe('/accounts/' + acct.stripe_account_id + '/login_links', {});
      return json({ url: l.url });
    }

    if (body.action === 'teacher_payout') {
      // "Send my earnings now": the teacher's available money goes to their Stripe account; Stripe then pays their bank on their schedule
      const r = await payTeacher(uid);
      return json(r, r.error ? 400 : 200);
    }

    if (body.action === 'test_topup') {
      // TEST MODE ONLY: put fake money in TalkAmigo's Stripe test balance (Stripe's special test card, available at once)
      if (!STRIPE.startsWith('sk_test_') && !STRIPE.startsWith('rk_test_')) return json({ error: 'test_only' }, 403);
      const cur = String(body.currency || 'eur').toLowerCase();
      if (!['eur', 'gbp', 'chf'].includes(cur)) return json({ error: 'bad_currency' }, 400);
      // Payment Intents with Stripe's test card whose money is available at once (the old Charges method is retired)
      const pi = await stripe('/payment_intents', { amount: '5000', currency: cur, payment_method: 'pm_card_bypassPending', 'automatic_payment_methods[enabled]': 'true', 'automatic_payment_methods[allow_redirects]': 'never', confirm: 'true', description: 'TalkAmigo test top-up' }, 'POST', 'topup2-' + uid + '-' + Date.now());
      if (pi.status !== 'succeeded') return json({ error: 'topup_' + pi.status }, 400);
      return json({ ok: true, amount_minor: pi.amount, currency: pi.currency });
    }

    if (body.action === 'schedule') {
      // when Stripe pays this person's bank: daily, weekly (on a weekday) or monthly (on a day of the month)
      if (!acct) return json({ error: 'payout_account_not_ready' }, 400);
      const iv = String(body.interval || '');
      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
      if (!['daily', 'weekly', 'monthly'].includes(iv)) return json({ error: 'bad_interval' }, 400);
      let anchor: string | null = null;
      const p: Record<string, string> = { 'settings[payouts][schedule][interval]': iv };
      if (iv === 'daily') p['settings[payouts][schedule][delay_days]'] = 'minimum';
      if (iv === 'weekly') { anchor = days.includes(String(body.anchor)) ? String(body.anchor) : 'friday'; p['settings[payouts][schedule][weekly_anchor]'] = anchor; }
      if (iv === 'monthly') { const d = Math.min(31, Math.max(1, Math.floor(Number(body.anchor) || 1))); anchor = String(d); p['settings[payouts][schedule][monthly_anchor]'] = anchor; }
      await stripe('/accounts/' + acct.stripe_account_id, p);
      await db('/rest/v1/payout_accounts?user_id=eq.' + uid, { method: 'PATCH', body: JSON.stringify({ payout_interval: iv, payout_anchor: anchor, updated_at: new Date().toISOString() }) });
      return json({ schedule: { interval: iv, anchor } });
    }

    if (body.action === 'approve') {
      if (!(await allowed('money.approve'))) return json({ error: 'team_only' }, 403);
      if (!(await fresh())) return json({ error: 'fresh_code_needed' }, 403);
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'bad_id' }, 400);
      // 1. claim it (only one approval can go through; re-checks the balance; you can't approve your own)
      let co;
      try { co = await db('/rest/v1/rpc/claim_cashout', { method: 'POST', body: JSON.stringify({ p_id: id, p_team: uid }) }); }
      catch (e) { const m = (String((e as Error).message).match(/not_in_review|not_your_own|payout_account_not_ready|negative_balance|not_allowed/) || [])[0]; if (m) return json({ error: m }, 400); throw e; }
      const pa = (await db('/rest/v1/payout_accounts?user_id=eq.' + co.user_id + '&select=*'))[0];
      // 2. send the money. Diamonds go back ONLY when Stripe clearly refused (4xx). If we don't know (network / 5xx),
      //    the cash-out stays "sending" for the team to check in Stripe — never paid twice.
      const r = await fetch('https://api.stripe.com/v1/transfers', { method: 'POST', headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': 'transfer-' + co.id },
        body: new URLSearchParams({ amount: String(co.amount_minor), currency: co.currency, destination: pa.stripe_account_id, transfer_group: 'cashout_' + co.id, 'metadata[cash_out]': co.id }) }).catch(() => null);
      const tr = r ? await r.json().catch(() => null) : null;
      if (r && r.ok && tr?.id) {
        await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'sent', stripe_transfer_id: tr.id, updated_at: new Date().toISOString() }) })
          .catch((e) => console.error('payouts: transfer ' + tr.id + ' sent but status not saved for ' + co.id, (e as Error).message));
        return json({ ok: true, transfer: tr.id });
      }
      if (r && r.status >= 400 && r.status < 500) {
        await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'failed', failure: String(tr?.error?.message || r.status).slice(0, 200), updated_at: new Date().toISOString() }) });
        await db('/rest/v1/currency_transactions?on_conflict=idempotency_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: co.user_id, currency: 'diamonds', amount: co.diamonds, kind: 'cashout_return', ref: co.id, idempotency_key: 'cashout_return:' + co.id }) });
        return json({ error: tr?.error?.message || 'transfer_refused' }, 502);
      }
      await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ failure: 'unknown result: check transfer_group cashout_' + co.id + ' in Stripe', updated_at: new Date().toISOString() }) }).catch(() => {});
      return json({ error: 'unknown_result', cash_out: co.id }, 502);
    }

    if (body.action === 'retry') {
      // TEAM ONLY: a cash-out stuck in "sending" (unknown result) — look it up in Stripe and finish it
      if (!(await allowed('money.approve'))) return json({ error: 'team_only' }, 403);
      if (!(await fresh())) return json({ error: 'fresh_code_needed' }, 403);
      const id = String(body.id || ''); if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'bad_id' }, 400);
      const co = (await db('/rest/v1/cash_outs?id=eq.' + id + '&select=*'))[0];
      if (!co || co.status !== 'sending') return json({ error: 'not_sending' }, 400);
      const list = await stripe('/transfers?transfer_group=cashout_' + co.id + '&limit=1', {}, 'GET');
      const tr = list.data?.[0];
      if (tr) { await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'sent', stripe_transfer_id: tr.id, failure: null, updated_at: new Date().toISOString() }) }); return json({ ok: true, transfer: tr.id }); }
      await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'review', updated_at: new Date().toISOString() }) });
      return json({ ok: true, back_to_review: true });
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (e) { console.error('payouts', (e as Error).message); return json({ error: (e as Error).message }, /^stripe:/.test((e as Error).message) ? 502 : 500); }
});
