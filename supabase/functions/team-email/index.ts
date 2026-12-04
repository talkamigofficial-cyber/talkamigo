// Emails from the TalkAmigo team to one member (or to someone who wrote through the website), in the TalkAmigo look.
// Called only by the admin website with the team member's own login (Authorization: Bearer <access token>). POST JSON:
//   { to_user | enquiry, template, subject, message, lang?, sample? }
//     to_user / enquiry : who it is for (the address is looked up on the server, never sent by the browser)
//     template          : which ready-written message it started from (its button, if any, comes from the database)
//     lang              : 'en' | 'fr' | 'es' — the language the message is written in. Left out = the member's app language.
//                         It sets the fixed words around the message (greeting, sign-off, button, footer).
//     sample: true      : send it to the team's own inbox instead, to see how it looks
// Checks, in order: signed in → on the team with a role that may write to members → second sign-in step →
// authenticator code typed in the last few minutes → hourly limit → the text itself. Every email is recorded
// (admin_emails + audit log). Addresses ending in .invalid are test people: recorded, never handed to the mail service.
// Secrets: BREVO_API_KEY, SENDER_EMAIL. SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are automatic.
const env = (k: string) => Deno.env.get(k) ?? '';
const SB = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY');
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const db = async (path: string, body?: unknown) => {
  const r = await fetch(SB + path, { method: body === undefined ? 'GET' : 'POST', headers: { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); if (!r.ok) throw new Error(t.slice(0, 300)); return t ? JSON.parse(t) : null;
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

// The TalkAmigo look: white card on light grey, red band at the top with the name on a white plate ("Talk" near-black + "Amigo" red), red button.
// (The admin website shows the same layout as a preview: admin/src/email.tsx. Change both together.)
// The fixed words around the message, in the three email languages (French always "tu").
type Lang = 'en' | 'fr' | 'es';
const WORDS: Record<Lang, { hi: (n: string) => string; team: string; foot: string; buttons: Record<string, string> }> = {
  en: { hi: (n) => `Hi ${n || 'there'},`, team: 'The TalkAmigo team', buttons: {},
    foot: 'This message is from the TalkAmigo team about your account or a question you sent us. You can reply to this email. We will never ask for your password, a sign-in code or your bank details by email.' },
  fr: { hi: (n) => (n ? `Bonjour ${n},` : 'Bonjour,'), team: 'L’équipe TalkAmigo', buttons: { 'Open TalkAmigo': 'Ouvrir TalkAmigo', 'Plan my first lesson': 'Prévoir mon premier cours' },
    foot: 'Ce message vient de l’équipe TalkAmigo, au sujet de ton compte ou d’une question que tu nous as envoyée. Tu peux répondre à cet e-mail. Nous ne te demanderons jamais ton mot de passe, un code de connexion ni tes coordonnées bancaires par e-mail.' },
  es: { hi: (n) => (n ? `Hola, ${n}:` : 'Hola:'), team: 'El equipo de TalkAmigo', buttons: { 'Open TalkAmigo': 'Abrir TalkAmigo', 'Plan my first lesson': 'Planificar mi primera clase' },
    foot: 'Este mensaje es del equipo de TalkAmigo, sobre tu cuenta o una pregunta que nos enviaste. Puedes responder a este correo. Nunca te pediremos tu contraseña, un código de inicio de sesión ni tus datos bancarios por correo.' },
};
export function html(name: string, subject: string, message: string, button?: { label: string; url: string } | null, lang: Lang = 'en'): string {
  const W = WORDS[lang];
  const paras = message.trim().split(/\n{2,}/).map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 16px;color:#111114">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  return `<div style="background:#F4F4F6;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #ECECF0">
<div style="background:#E0101F;background-image:linear-gradient(135deg,#FF3B2F 0%,#E0101F 55%,#A50A16 100%);padding:22px 28px">
<span style="display:inline-block;background:#ffffff;border-radius:12px;padding:8px 14px;font-size:22px;font-weight:800;letter-spacing:-.3px;line-height:1.1"><span style="color:#111114">Talk</span><span style="color:#E0101F">Amigo</span></span>
</div>
<div style="padding:28px 28px 8px">
<h1 style="font-size:20px;line-height:1.3;font-weight:800;margin:0 0 16px;color:#111114">${esc(subject)}</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 16px;color:#111114">${esc(W.hi(name))}</p>
${paras}
${button ? `<p style="margin:6px 0 22px"><a href="${esc(button.url)}" style="display:inline-block;background:#E0101F;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:14px">${esc(W.buttons[button.label] ?? button.label)}</a></p>` : ''}
<p style="font-size:15px;line-height:1.6;margin:0 0 20px;color:#111114">${esc(W.team)}</p>
</div>
<div style="padding:16px 28px 22px;border-top:1px solid #ECECF0;background:#FAFAFB">
<p style="font-size:12px;line-height:1.5;margin:0;color:#6B6B76"><b style="color:#E0101F">Speak. Connect. Belong.</b><br>${esc(W.foot)}</p>
</div></div></div>`;
}

const SAY: Record<string, [number, string]> = { not_allowed: [403, 'team_only'], too_many_emails: [429, 'too_many_emails'], no_email: [400, 'no_email'], not_found: [404, 'not_found'], bad_target: [400, 'bad_target'] };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'post_only' }, 405);
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const ur = await fetch(SB + '/auth/v1/user', { headers: { apikey: SRK, Authorization: 'Bearer ' + tok } });
  if (!ur.ok) return json({ error: 'not_signed_in' }, 401);
  const uid = (await ur.json()).id as string;
  const b = await req.json().catch(() => ({})) as { to_user?: string; enquiry?: string; template?: string; subject?: string; message?: string; lang?: string; sample?: boolean };
  try {
    let who: { email: string; name: string | null; lang: Lang };
    try { who = await db('/rest/v1/rpc/admin_email_start', { p_actor: uid, p_user: b.to_user ?? null, p_enquiry: b.enquiry ?? null }); }
    catch (e) { const k = Object.keys(SAY).find((x) => (e as Error).message.includes(x)); return k ? json({ error: SAY[k][1] }, SAY[k][0]) : json({ error: 'server_error' }, 500); }
    const aal = (() => { try { return JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal; } catch { return 'aal1'; } })();
    if (aal !== 'aal2' && (await db('/rest/v1/rpc/uid_needs_two_step', { p_uid: uid })) === true) return json({ error: 'team_only' }, 403);
    const fresh = await fetch(SB + '/rest/v1/rpc/two_step_fresh', { method: 'POST', headers: { apikey: SRK, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' }).then((r) => r.json()).catch(() => false);
    if (fresh !== true) return json({ error: 'fresh_code_needed' }, 403);

    const subject = (b.subject ?? '').replace(/\s+/g, ' ').trim(), message = (b.message ?? '').replace(/\r/g, '').trim();
    if (subject.length < 3 || subject.length > 150) return json({ error: 'bad_subject' }, 400);
    if (message.length < 10 || message.length > 4000) return json({ error: 'bad_message' }, 400);
    if (/\[[^\]]*\]/.test(subject + message)) return json({ error: 'unfilled' }, 400);
    const tpl = (await db('/rest/v1/admin_email_templates?key=eq.' + encodeURIComponent(b.template ?? '') + '&active=is.true&select=key,button_label,button_url'))[0];
    if (!tpl) return json({ error: 'bad_template' }, 400);
    const button = tpl.button_label && tpl.button_url ? { label: tpl.button_label, url: tpl.button_url } : null;
    const name = (who.name ?? '').trim();
    const lang: Lang = b.lang === 'en' || b.lang === 'fr' || b.lang === 'es' ? b.lang : who.lang === 'fr' || who.lang === 'es' ? who.lang : 'en';

    const sender = env('SENDER_EMAIL'), sample = b.sample === true, to = sample ? sender : who.email;
    const record = async (status: string, error: string | null) => { const id = await db('/rest/v1/rpc/admin_email_done', { p_actor: uid, p_user: b.to_user ?? null, p_enquiry: sample ? null : b.enquiry ?? null, p_email: to,
      p_template: tpl.key, p_subject: subject, p_body: message, p_status: status, p_error: error }); if (lang !== 'en' && id) await db('/rest/v1/rpc/admin_email_lang', { p_id: id, p_lang: lang }).catch(() => null); };
    if (!sample && /\.invalid$/i.test(to)) { await record('test', 'Test address: recorded, not sent.'); return json({ ok: true, status: 'test', lang }); }
    if (!env('BREVO_API_KEY') || !sender) return json({ error: 'mail_not_set_up' }, 503);
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'TalkAmigo', email: sender }, replyTo: { name: 'TalkAmigo', email: sender }, to: [{ email: to, name: name || undefined }],
        subject: (sample ? 'Sample: ' : '') + subject, htmlContent: html(name, subject, message, button, lang),
        textContent: `${WORDS[lang].hi(name)}\n\n${message}\n\n${WORDS[lang].team}\n\nSpeak. Connect. Belong.` }) });
    if (!r.ok) { const why = (await r.text()).slice(0, 300); await record('failed', why); return json({ error: 'mail_failed' }, 502); }
    await record(sample ? 'test' : 'sent', sample ? 'Sample sent to the team inbox.' : null);
    return json({ ok: true, status: sample ? 'sample' : 'sent', lang });
  } catch (e) { console.error(e); return json({ error: 'server_error' }, 500); }
});
