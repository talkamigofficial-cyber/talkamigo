// Reminder emails for unfinished sign-ups (founder, 29 Nov 2026).
// Called every hour by the database's scheduler (pg_cron → this function, with the x-cron-secret header).
// Sends at most 2 short reminders per person (≈1 day and ≈3 days after starting), in the language they signed up in,
// through Brevo's free plan. GET ?u=<user id>&t=<signature> is the "don't remind me again" link.
// Secrets (Supabase → Edge Functions → Secrets): BREVO_API_KEY, SENDER_EMAIL (added by the founder), CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

const env = (k: string) => Deno.env.get(k) ?? '';
const SB = env('SUPABASE_URL');
const SRK = env('SUPABASE_SERVICE_ROLE_KEY');

type Copy = { subject: string; hello: string; body: string; button: string; last: string; stop: string; stopped: string };
const COPY: Record<string, Copy> = {
  en: { subject: 'Your TalkAmigo account is almost ready', hello: 'Hi!', body: 'You started creating your TalkAmigo account but didn’t finish. It only takes a minute: open the app and log in with this email to pick up where you left off.', button: 'Open TalkAmigo', last: 'This is our last reminder.', stop: 'Don’t remind me again', stopped: 'Done. We won’t remind you again.' },
  fr: { subject: 'Ton compte TalkAmigo est presque prêt', hello: 'Salut !', body: 'Tu as commencé à créer ton compte TalkAmigo sans le terminer. Ça ne prend qu’une minute : ouvre l’app et connecte-toi avec cet e-mail pour reprendre où tu t’étais arrêté·e.', button: 'Ouvrir TalkAmigo', last: 'C’est notre dernier rappel.', stop: 'Ne plus me le rappeler', stopped: 'C’est noté. On ne te le rappellera plus.' },
  es: { subject: 'Tu cuenta de TalkAmigo está casi lista', hello: '¡Hola!', body: 'Empezaste a crear tu cuenta de TalkAmigo pero no la terminaste. Solo lleva un minuto: abre la app e inicia sesión con este correo para seguir donde lo dejaste.', button: 'Abrir TalkAmigo', last: 'Este es nuestro último recordatorio.', stop: 'No volver a recordármelo', stopped: 'Hecho. No te lo volveremos a recordar.' },
  pt: { subject: 'Sua conta TalkAmigo está quase pronta', hello: 'Oi!', body: 'Você começou a criar sua conta TalkAmigo, mas não terminou. Leva só um minuto: abra o app e entre com este e-mail para continuar de onde parou.', button: 'Abrir o TalkAmigo', last: 'Este é nosso último lembrete.', stop: 'Não me lembrar mais', stopped: 'Pronto. Não vamos lembrar de novo.' },
  de: { subject: 'Dein TalkAmigo-Konto ist fast fertig', hello: 'Hallo!', body: 'Du hast angefangen, dein TalkAmigo-Konto zu erstellen, aber nicht abgeschlossen. Es dauert nur eine Minute: Öffne die App und melde dich mit dieser E-Mail an, um weiterzumachen.', button: 'TalkAmigo öffnen', last: 'Das ist unsere letzte Erinnerung.', stop: 'Nicht mehr erinnern', stopped: 'Erledigt. Wir erinnern dich nicht mehr.' },
  it: { subject: 'Il tuo account TalkAmigo è quasi pronto', hello: 'Ciao!', body: 'Hai iniziato a creare il tuo account TalkAmigo senza finirlo. Basta un minuto: apri l’app e accedi con questa email per riprendere da dove avevi lasciato.', button: 'Apri TalkAmigo', last: 'Questo è il nostro ultimo promemoria.', stop: 'Non ricordarmelo più', stopped: 'Fatto. Non te lo ricorderemo più.' },
  ja: { subject: 'TalkAmigoのアカウント作成がもうすぐ完了します', hello: 'こんにちは！', body: 'TalkAmigoのアカウント作成が途中のままです。1分で終わります。アプリを開いて、このメールアドレスでログインすると続きから始められます。', button: 'TalkAmigoを開く', last: 'これが最後のお知らせです。', stop: '今後は通知しない', stopped: '設定しました。今後お知らせは送りません。' },
  ar: { subject: 'حسابك في TalkAmigo جاهز تقريبًا', hello: 'مرحبًا!', body: 'بدأت إنشاء حسابك في TalkAmigo لكنك لم تكمله. لن يستغرق الأمر سوى دقيقة: افتح التطبيق وسجّل الدخول بهذا البريد لتكمل من حيث توقفت.', button: 'افتح TalkAmigo', last: 'هذا آخر تذكير منا.', stop: 'لا تذكّرني مجددًا', stopped: 'تم. لن نذكّرك مجددًا.' },
};

async function sign(uid: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env('CRON_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('optout:' + uid)));
  return btoa(String.fromCharCode(...sig)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c] as string)).slice(0, 32);
}

const db = (path: string, init: RequestInit = {}) =>
  fetch(SB + path, { ...init, headers: { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates', ...(init.headers || {}) } });

function html(c: Copy, rtl: boolean, isLast: boolean, stopUrl: string): string {
  return `<div dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:440px;margin:0 auto;padding:28px 24px;color:#111114;background:#fff">
<div style="font-size:26px;font-weight:800;margin:0 0 18px"><span style="color:#111114">Talk</span><span style="color:#E0101F">Amigo</span></div>
<p style="font-size:17px;font-weight:700;margin:0 0 8px">${c.hello}</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">${c.body}</p>
<a href="talkamigo://" style="display:inline-block;background:#E0101F;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:14px">${c.button}</a>
${isLast ? `<p style="font-size:13px;color:#6B6B76;margin:20px 0 0">${c.last}</p>` : ''}
<p style="font-size:12px;margin:20px 0 0"><a href="${stopUrl}" style="color:#6B6B76">${c.stop}</a></p></div>`;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // "Don't remind me again"
  if (req.method === 'GET' && url.searchParams.get('u')) {
    const uid = url.searchParams.get('u')!, t = url.searchParams.get('t') || '';
    const lang = (url.searchParams.get('l') || 'en').slice(0, 2);
    if (t && t === (await sign(uid))) {
      await db('/rest/v1/signup_reminders', { method: 'POST', body: JSON.stringify({ user_id: uid, opted_out: true }) });
      return new Response(`<meta name="viewport" content="width=device-width"><p style="font-family:sans-serif;padding:24px">${(COPY[lang] || COPY.en).stopped}</p>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    return new Response('Link not valid', { status: 400 });
  }
  // the hourly job
  if (!env('CRON_SECRET') || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('forbidden', { status: 403 });
  if (!env('BREVO_API_KEY') || !env('SENDER_EMAIL')) return Response.json({ sent: 0, note: 'BREVO_API_KEY / SENDER_EMAIL not set yet' });
  // test: {"test":"<lang>"} sends one sample reminder to SENDER_EMAIL (to check the Brevo key works)
  let body: { test?: string } = {}; try { body = await req.json(); } catch { /* empty */ }
  if (body.test) {
    const lang = COPY[body.test] ? body.test : 'en', c = COPY[lang];
    const mail = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'TalkAmigo', email: env('SENDER_EMAIL') }, to: [{ email: env('SENDER_EMAIL') }], subject: '[Test] ' + c.subject, htmlContent: html(c, lang === 'ar', false, SB + '/functions/v1/signup-reminders') }) });
    return Response.json({ test: lang, brevo: mail.status, detail: mail.ok ? 'sent' : (await mail.text()).slice(0, 200) });
  }
  const r = await db('/rest/v1/rpc/unfinished_signups', { method: 'POST', body: '{}' });
  if (!r.ok) return Response.json({ error: await r.text() }, { status: 500 });
  const people = (await r.json()) as { user_id: string; email: string; lang: string; sent_count: number }[];
  let sent = 0;
  for (const p of people) {
    const lang = COPY[p.lang] ? p.lang : 'en', c = COPY[lang], isLast = p.sent_count >= 1;
    const stopUrl = `${SB}/functions/v1/signup-reminders?u=${p.user_id}&t=${await sign(p.user_id)}&l=${lang}`;
    // record it first: if anything fails after this, the person is never emailed twice in a row
    const rec = await db('/rest/v1/signup_reminders', { method: 'POST', body: JSON.stringify({ user_id: p.user_id, sent_count: p.sent_count + 1, last_sent_at: new Date().toISOString() }) });
    if (!rec.ok) { console.error('signup-reminders: could not record', p.user_id, await rec.text()); continue; }
    const mail = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'TalkAmigo', email: env('SENDER_EMAIL') }, to: [{ email: p.email }], subject: c.subject, htmlContent: html(c, lang === 'ar', isLast, stopUrl), headers: { 'List-Unsubscribe': `<${stopUrl}>` } }),
    });
    if (mail.ok) sent++;
    else await db('/rest/v1/signup_reminders', { method: 'POST', body: JSON.stringify({ user_id: p.user_id, sent_count: p.sent_count, last_sent_at: null }) });
  }
  return Response.json({ checked: people.length, sent });
});
