// Stripe → TalkAmigo updates (verified with STRIPE_WEBHOOK_SECRET). Handles:
//   account.updated   → payout account ready or not
//   transfer.reversed → cash-out failed, Diamonds given back (once, idempotent)
//   payout.paid / payout.failed on a connected account → the latest sent cash-out is marked paid / failed (+ Diamonds back)
const env = (k: string) => Deno.env.get(k) ?? '';
const SB = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY'), WH = env('STRIPE_WEBHOOK_SECRET');
const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(SB + path, { ...init, headers: { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
  const t = await r.text(); if (!r.ok) throw new Error('db ' + r.status + ' ' + t.slice(0, 200)); return t ? JSON.parse(t) : null;
};
async function verify(payload: string, header: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]));
  const t = parts['t'], sigs = header.split(',').filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(WH), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(t + '.' + payload)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  return sigs.includes(hex);
}
const giveBack = async (co: { id: string; user_id: string; diamonds: number }, why: string) => {
  await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'failed', failure: why, updated_at: new Date().toISOString() }) });
  await db('/rest/v1/currency_transactions', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: co.user_id, currency: 'diamonds', amount: co.diamonds, kind: 'cashout_return', ref: co.id, idempotency_key: 'cashout_return:' + co.id }) });
};
Deno.serve(async (req) => {
  const payload = await req.text();
  if (!WH || !(await verify(payload, req.headers.get('stripe-signature') || ''))) return new Response('bad signature', { status: 400 });
  const ev = JSON.parse(payload), o = ev.data?.object || {};
  try {
    if (ev.type === 'account.updated') {
      await db('/rest/v1/payout_accounts?stripe_account_id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ details_submitted: !!o.details_submitted, payouts_enabled: !!o.payouts_enabled, updated_at: new Date().toISOString() }) });
    } else if (ev.type === 'transfer.reversed') {
      const co = (await db('/rest/v1/cash_outs?stripe_transfer_id=eq.' + o.id + '&select=*'))[0];
      if (co && co.status !== 'failed') await giveBack(co, 'transfer reversed');
    } else if ((ev.type === 'payout.paid' || ev.type === 'payout.failed') && ev.account) {
      const pa = (await db('/rest/v1/payout_accounts?stripe_account_id=eq.' + ev.account + '&select=user_id'))[0];
      if (pa) {
        const co = (await db('/rest/v1/cash_outs?user_id=eq.' + pa.user_id + '&status=eq.sent&order=created_at.asc&limit=1&select=*'))[0];
        if (co) { if (ev.type === 'payout.paid') await db('/rest/v1/cash_outs?id=eq.' + co.id, { method: 'PATCH', body: JSON.stringify({ status: 'paid', updated_at: new Date().toISOString() }) }); else await giveBack(co, o.failure_message || 'payout failed'); }
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) { return new Response('error: ' + (e as Error).message, { status: 500 }); }
});
