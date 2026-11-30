// Stripe → TalkAmigo updates (verified with STRIPE_WEBHOOK_SECRET). Handles:
//   account.updated   → payout account ready or not
//   transfer.reversed → cash-out failed, Diamonds given back (once, idempotent). Platform event: subscribe it on an
//                       endpoint for YOUR account (not only "connected accounts"); both secrets are accepted.
//   payout.paid / payout.failed on a connected account → the cash-outs whose transfers that payout carried are marked
//     paid / payout_failed. A failed bank payout does NOT give Diamonds back: the money is still in their Stripe
//     balance and Stripe pays it again once their bank details are fixed (Diamonds back only if we reverse the transfer).
const env = (k: string) => Deno.env.get(k) ?? '';
const SB = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY'), STRIPE = env('STRIPE_SECRET_KEY');
const WHS = [env('STRIPE_WEBHOOK_SECRET'), env('STRIPE_WEBHOOK_SECRET_PLATFORM')].filter(Boolean);
const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(SB + path, { ...init, headers: { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
  const t = await r.text(); if (!r.ok) throw new Error('db ' + r.status + ' ' + t.slice(0, 200)); return t ? JSON.parse(t) : null;
};
async function verify(payload: string, header: string): Promise<boolean> {
  for (const WH of WHS) if (await verifyWith(payload, header, WH)) return true;
  return false;
}
async function verifyWith(payload: string, header: string, WH: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]));
  const t = parts['t'], sigs = header.split(',').filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
  if (!t || !Number.isFinite(Number(t)) || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(WH), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(t + '.' + payload)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  // constant-time compare
  return sigs.some((x) => x.length === hex.length && [...x].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}
const giveBack = async (co: { id: string; user_id: string; diamonds: number }, why: string) => {
  await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'failed', failure: why, updated_at: new Date().toISOString() }) });
  await db('/rest/v1/currency_transactions?on_conflict=idempotency_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: co.user_id, currency: 'diamonds', amount: co.diamonds, kind: 'cashout_return', ref: co.id, idempotency_key: 'cashout_return:' + co.id }) });
};
Deno.serve(async (req) => {
  const payload = await req.text();
  if (!WHS.length || !(await verify(payload, req.headers.get('stripe-signature') || ''))) return new Response('bad signature', { status: 400 });
  const ev = JSON.parse(payload), o = ev.data?.object || {};
  try {
    if (ev.type === 'account.updated') {
      await db('/rest/v1/payout_accounts?stripe_account_id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ details_submitted: !!o.details_submitted, payouts_enabled: !!o.payouts_enabled, updated_at: new Date().toISOString() }) });
    } else if (ev.type === 'transfer.reversed') {
      const co = (await db('/rest/v1/cash_outs?stripe_transfer_id=eq.' + o.id + '&select=*'))[0];
      if (co && co.status !== 'failed') await giveBack(co, 'transfer reversed');
    } else if ((ev.type === 'payout.paid' || ev.type === 'payout.failed') && ev.account) {
      // which of our transfers did this bank payout carry? (the payout's balance transactions, on their account)
      const r = await fetch('https://api.stripe.com/v1/balance_transactions?payout=' + encodeURIComponent(o.id) + '&type=payment&limit=100', { headers: { Authorization: 'Bearer ' + STRIPE, 'Stripe-Account': ev.account } });
      const bt = r.ok ? await r.json() : { data: [] };
      // on the connected account a transfer arrives as a payment (py_…) whose source_transfer is our tr_…
      const ids: string[] = [];
      for (const x of bt.data || []) {
        const src = x.source;
        if (typeof src === 'string' && src.startsWith('py_')) {
          const pr = await fetch('https://api.stripe.com/v1/charges/' + src, { headers: { Authorization: 'Bearer ' + STRIPE, 'Stripe-Account': ev.account } });
          const ch = pr.ok ? await pr.json() : null; if (ch?.source_transfer) ids.push(ch.source_transfer);
        }
      }
      const status = ev.type === 'payout.paid' ? 'paid' : 'payout_failed';
      for (const id of ids) {
        await db('/rest/v1/cash_outs?stripe_transfer_id=eq.' + id + '&status=in.(sent,payout_failed)', { method: 'PATCH', body: JSON.stringify({ status, failure: ev.type === 'payout.failed' ? (o.failure_message || 'bank payout failed') : null, updated_at: new Date().toISOString() }) });
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) { return new Response('error: ' + (e as Error).message, { status: 500 }); }
});
