// Write an email to one person from a ready-written message, see exactly how it will look, then send it.
// The server sends it (it finds the address itself, checks the role, asks for a fresh code and keeps a record).
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { explain, supabase, teamEmail } from './api';
import { Notice, useLoad, when } from './ui';
import { Icon } from './icons';

export type Lang = 'en' | 'fr' | 'es';
export const LANGS: [Lang, string][] = [['en', 'English'], ['fr', 'Français'], ['es', 'Español']];
export const langOf = (x: string | null | undefined): Lang => (x === 'fr' || x === 'es' ? x : 'en');
export type Texts = Partial<Record<Lang, { subject: string; body: string }>>;
type Template = { key: string; name: string; about: string; subject: string; body: string; button_label: string | null; button_url: string | null; texts?: Texts };
export type EmailTo = { user?: string; enquiry?: string; name: string | null; email: string; start?: string; lang?: Lang };
/** The words of a message in one language; a language that has not been written yet falls back to English. */
export const textIn = (t: { subject: string; body: string; texts?: Texts }, lang: Lang) => (lang !== 'en' && t.texts?.[lang]) || { subject: t.subject, body: t.body };
/** "for 7 days" in the member's language (the automatic suspension email). */
export const lengthWords = (days: string, lang: Lang) => days === 'forever'
  ? { en: 'until further notice', fr: 'jusqu’à nouvel ordre', es: 'hasta nuevo aviso' }[lang]
  : { en: days === '1' ? 'for 1 day' : `for ${days} days`, fr: days === '1' ? 'pour 1 jour' : `pour ${days} jours`, es: days === '1' ? 'durante 1 día' : `durante ${days} días` }[lang];

// The fixed words around the message. Same as supabase/functions/team-email (WORDS). Change both together.
const WORDS: Record<Lang, { hi: (n: string) => string; team: string; foot: string; buttons: Record<string, string> }> = {
  en: { hi: (n) => `Hi ${n || 'there'},`, team: 'The TalkAmigo team', buttons: {},
    foot: 'This message is from the TalkAmigo team about your account or a question you sent us. You can reply to this email. We will never ask for your password, a sign-in code or your bank details by email.' },
  fr: { hi: (n) => (n ? `Bonjour ${n},` : 'Bonjour,'), team: 'L’équipe TalkAmigo', buttons: { 'Open TalkAmigo': 'Ouvrir TalkAmigo', 'Plan my first lesson': 'Prévoir mon premier cours' },
    foot: 'Ce message vient de l’équipe TalkAmigo, au sujet de ton compte ou d’une question que tu nous as envoyée. Tu peux répondre à cet e-mail. Nous ne te demanderons jamais ton mot de passe, un code de connexion ni tes coordonnées bancaires par e-mail.' },
  es: { hi: (n) => (n ? `Hola, ${n}:` : 'Hola:'), team: 'El equipo de TalkAmigo', buttons: { 'Open TalkAmigo': 'Abrir TalkAmigo', 'Plan my first lesson': 'Planificar mi primera clase' },
    foot: 'Este mensaje es del equipo de TalkAmigo, sobre tu cuenta o una pregunta que nos enviaste. Puedes responder a este correo. Nunca te pediremos tu contraseña, un código de inicio de sesión ni tus datos bancarios por correo.' },
};

// Same layout as the real email (supabase/functions/team-email). Change both together.
export function Preview({ name, subject, message, button, lang = 'en' }: { name: string | null; subject: string; message: string; button: string | null; lang?: Lang }) {
  const W = WORDS[lang];
  const blank = (t: string) => t.split(/(\[[^\]]*\])/).map((part, i) => (/^\[.*\]$/.test(part) ? <mark key={i}>{part}</mark> : part));
  return (
    <div className="mail" aria-label="How the email will look">
      <div className="mailcard">
        <div className="mailedge"><span className="maillogo"><span>Talk</span><b>Amigo</b></span></div>
        <div className="mailbody">
          <h3>{subject ? blank(subject) : <em>Subject</em>}</h3>
          <p>{W.hi(name ?? '')}</p>
          {message.trim() ? message.trim().split(/\n{2,}/).map((p, i) => <p key={i}>{blank(p)}</p>) : <p><em>Your message will show here.</em></p>}
          {button && <p><span className="mailbtn">{W.buttons[button] ?? button}</span></p>}
          <p>{W.team}</p>
        </div>
        <div className="mailfoot"><b>Speak. Connect. Belong.</b><br />{W.foot}</div>
      </div>
    </div>
  );
}

export function EmailBox({ to, onClose, onSent }: { to: EmailTo; onClose: () => void; onSent: (text: string) => void }) {
  const { data: list, error } = useLoad(async () => {
    const { data, error } = await supabase.from('admin_email_templates').select('key,name,about,subject,body,button_label,button_url,auto,texts').eq('active', true).order('sort');
    if (error) throw error;
    return (data as (Template & { auto: boolean })[]).filter((t) => !t.auto);
  }, []);
  const [key, setKey] = useState(''); const [subject, setSubject] = useState(''); const [message, setMessage] = useState(''); const [lang, setLang] = useState<Lang>(to.lang ?? 'en');
  const [busy, setBusy] = useState(''); const [problem, setProblem] = useState(''); const [note, setNote] = useState('');
  const tpl = useMemo(() => list?.find((t) => t.key === key), [list, key]);
  function pick(k: string, l: Lang = lang) { const t = list?.find((x) => x.key === k); if (!t) return; const w = textIn(t, l); setKey(k); setLang(l); setSubject(w.subject); setMessage(w.body); setProblem(''); setNote(''); }
  const missing = !!tpl && lang !== 'en' && key !== 'blank' && !tpl.texts?.[lang];
  useEffect(() => { if (list && !key) pick(list.find((t) => t.key === to.start)?.key ?? list[0]?.key ?? ''); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [list]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose, busy]);
  const gaps = (subject + message).match(/\[[^\]]*\]/g) ?? [];
  const ready = subject.trim().length >= 3 && message.trim().length >= 10 && gaps.length === 0;
  const why = !subject.trim() ? 'Add a subject.' : message.trim().length < 10 ? 'Write your message.' : gaps.length ? `Replace the highlighted ${gaps.length === 1 ? 'part' : 'parts'} in [brackets] with your own words.` : '';

  async function send(sample: boolean) {
    setBusy(sample ? 'sample' : 'send'); setProblem(''); setNote('');
    try {
      const r = await teamEmail({ to_user: to.user, enquiry: to.enquiry, template: key, subject, message, lang, sample });
      if (sample) setNote('A sample is on its way to the team inbox. Nothing was sent to ' + (to.name ?? to.email) + '.');
      else onSent(r.status === 'test' ? 'This is a test person: the email was recorded but not sent.' : `Email sent to ${to.email}. It is recorded on this page and in the audit log.`);
    } catch (e) { setProblem(explain(e)); }
    setBusy('');
  }
  const [tab, setTab] = useState<'write' | 'look'>('write');
  return createPortal(
    <div className="veil sheet" onClick={() => !busy && onClose()}>
      <div className="dialog wide mailbox" role="dialog" aria-modal="true" aria-label="Write an email" onClick={(e) => e.stopPropagation()}>
        <header className="mailhead">
          <span className="tic red"><Icon name="mail" /></span>
          <div><h2>Email {to.name ?? to.email}</h2><p className="muted small">To {to.email}</p></div>
          <button className="iconbtn" aria-label="Close" onClick={onClose} disabled={!!busy}><Icon name="x" /></button>
        </header>
        <div className="seg mailtabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'write'} aria-pressed={tab === 'write'} onClick={() => setTab('write')}><Icon name="edit" size={14} />Write</button>
          <button type="button" role="tab" aria-selected={tab === 'look'} aria-pressed={tab === 'look'} onClick={() => setTab('look')}><Icon name="mail" size={14} />Preview</button>
        </div>
        <div className={'mailscroll show-' + tab}>
          {error && <Notice>{error}</Notice>}
          <div className="mailgrid">
            <div className="mailform">
              <label htmlFor="mail-about">What is it about?</label>
              <select id="mail-about" value={key} onChange={(e) => pick(e.target.value)}>{list?.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</select>
              {tpl?.about && <p className="muted small">{tpl.about}</p>}
              <label id="mail-lang-label">Language of the email</label>
              <div className="seg langseg" role="group" aria-labelledby="mail-lang-label">
                {LANGS.map(([l, n]) => <button type="button" key={l} aria-pressed={lang === l} onClick={() => lang !== l && pick(key, l)}>{n}</button>)}
              </div>
              <p className="muted small">{to.user ? `${to.name ?? 'This person'} uses the app in ${LANGS.find(([l]) => l === (to.lang ?? 'en'))?.[1]}.` : 'Pick the language this person wrote to you in.'} Changing the language puts the ready-written words back.</p>
              {missing && <Notice kind="info">This message has no {LANGS.find(([l]) => l === lang)?.[1]} version yet, so the English words are shown. You can add one on the Emails page.</Notice>}
              <label htmlFor="mail-subject">Subject</label>
              <input id="mail-subject" value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
              <label htmlFor="mail-message">Message</label>
              <textarea id="mail-message" rows={9} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} />
              <p className="muted small">“{WORDS[lang].hi(to.name ?? '')}” and “{WORDS[lang].team}” are added for you. Leave an empty line between paragraphs.</p>
            </div>
            <div className="maillook">
              <p className="muted small mailcap">This is what {to.name ?? 'they'} will see</p>
              <Preview name={to.name} subject={subject} message={message} button={tpl?.button_label ?? null} lang={lang} />
            </div>
          </div>
        </div>
        <footer className="mailbar">
          {why && <p className="mailwhy"><Icon name="edit" size={13} /> {why}</p>}
          {problem && <Notice>{problem}</Notice>}{note && <Notice kind="ok">{note}</Notice>}
          <div className="row end">
            <button className="btn" onClick={() => send(true)} disabled={!ready || !!busy} title="Sends this email to the team's own inbox so you can see it">{busy === 'sample' ? 'Sending…' : 'Send me a sample'}</button>
            <button className="btn primary" onClick={() => send(false)} disabled={!ready || !!busy}><Icon name="mail" size={15} />{busy === 'send' ? 'Sending…' : 'Send email'}</button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

// The email that goes out by itself when the team acts on an account (suspend, plan, teacher…).
// The words come from the database; {length}, {reason} and {plan} are filled in from what was chosen.
// It is written in the member's app language (English when that language has no version yet).
export async function actionEmail(user: string, key: string, fill: Record<string, string> = {}, lang: Lang = 'en') {
  const { data, error } = await supabase.from('admin_email_templates').select('key,subject,body,auto,texts').eq('active', true).order('sort');
  if (error) throw error;
  const t = (data as { key: string; subject: string; body: string; texts?: Texts }[]).find((x) => x.key === key);
  if (!t) return null;   // switched off on the Emails page: this action does not email
  const used: Lang = lang !== 'en' && t.texts?.[lang] ? lang : 'en', w = textIn(t, used);
  const put = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => (fill[k] ?? '').replace(/\[/g, '(').replace(/\]/g, ')'));
  return teamEmail({ to_user: user, template: key, subject: put(w.subject), message: put(w.body), lang: used });
}

type Sent = { id: string; at: string; subject: string; body: string; status: string; error: string | null };
// Emails the team has sent to this person (newest first). Click one to read it.
export function SentEmails({ user, stamp }: { user: string; stamp: number }) {
  const { data } = useLoad(async () => {
    const { data, error } = await supabase.from('admin_emails').select('id,at,subject,body,status,error').eq('to_user', user).order('at', { ascending: false }).limit(20);
    if (error) throw error;
    return data as Sent[];
  }, [user, stamp]);
  if (!data?.length) return null;
  const LABEL: Record<string, [string, string]> = { sent: ['Sent', 'ok'], failed: ['Not sent', ''], test: ['Test', 'grey'] };
  return (
    <div className="card">
      <h2>Emails from the team</h2>
      {data.map((m) => (
        <details className="sentmail" key={m.id}>
          <summary><b>{m.subject}</b><span className={'pill ' + (LABEL[m.status]?.[1] ?? '')}>{LABEL[m.status]?.[0] ?? m.status}</span><span className="muted small">{when(m.at)}</span></summary>
          <p className="pre">{m.body}</p>{m.error && <p className="muted small">{m.error}</p>}
        </details>
      ))}
    </div>
  );
}
