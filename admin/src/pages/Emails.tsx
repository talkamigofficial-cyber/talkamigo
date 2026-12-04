// Emails: everything the team sends to members, in one place.
//   Sent            = every email that went out (who, to whom, the exact words).
//   Ready-written   = the messages the team starts from when writing to someone. Add, edit, switch off.
//   Automatic       = the emails that go out by themselves when the team acts on an account. Edit the words, switch each one on or off.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { can, explain, rpc, type Me } from '../api';
import { Confirm, Notice, Page, useLoad, when } from '../ui';
import { Icon } from '../icons';
import { LANGS, Preview, langOf, type Lang, type Texts } from '../email';

type Tpl = { key: string; name: string; about: string; subject: string; body: string; button_label: string | null; active: boolean; auto: boolean; updated_at: string; texts?: Texts };
type Sent = { lang?: string; id: string; at: string; to_email: string; to_user: string | null; to_name: string | null; subject: string; body: string; status: string; error: string | null; about: string; auto: boolean; by_name: string | null; website_reply: boolean };
const STATUS: Record<string, [string, string]> = { sent: ['Sent', 'ok'], failed: ['Not sent', ''], test: ['Test', 'grey'] };
// What the automatic emails fill in by themselves, and an example for the preview.
const FILLS: Record<string, [string, string]> = { length: ['how long the suspension lasts', 'for 7 days'], reason: ['the reason the team member typed', 'Repeated insults in a talk room.'], plan: ['the new plan', 'Plus'] };
const FILLS_IN: Record<string, Record<string, string>> = { fr: { length: 'pour 7 jours', reason: 'Insultes répétées dans un salon de parole.' }, es: { length: 'durante 7 días', reason: 'Insultos repetidos en una sala de charla.' } };
const NICE: Record<string, string> = { length: 'how long', reason: 'the reason', plan: 'the new plan' };
const shown = (t: string) => t.split(/(\{\w+\})/).map((part, i) => { const k = part.slice(1, -1); return /^\{\w+\}$/.test(part) && NICE[k] ? <mark key={i}>{NICE[k]}</mark> : part; });
const example = (t: string, lang: Lang = 'en') => t.replace(/\{(\w+)\}/g, (m, k: string) => FILLS_IN[lang]?.[k] ?? FILLS[k]?.[1] ?? m);

export function Emails({ me }: { me: Me }) {
  const [tab, setTab] = useState<'sent' | 'ready' | 'auto'>('sent');
  const TABS: [typeof tab, string][] = [['sent', 'Sent'], ['ready', 'Ready-written messages'], ['auto', 'Automatic emails']];
  return (
    <Page title="Emails" about="Everything TalkAmigo sends to members from this site: what went out, the messages you start from, and the emails that go out by themselves.">
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'sent' ? <SentList /> : <Texts auto={tab === 'auto'} mayEdit={can(me, 'config.write')} />}
    </Page>
  );
}

function SentList() {
  const [find, setFind] = useState(''); const [q, setQ] = useState(''); const [open, setOpen] = useState<Sent | null>(null);
  useEffect(() => { const t = setTimeout(() => setQ(find), 300); return () => clearTimeout(t); }, [find]);
  const { data, error, loading, setData } = useLoad(() => rpc<Sent[]>('admin_emails_list', { p_limit: 50, p_search: q }), [q]);
  const [more, setMore] = useState({ busy: false, done: false });
  async function older() { if (!data?.length) return; setMore({ busy: true, done: false });
    try { const next = await rpc<Sent[]>('admin_emails_list', { p_limit: 50, p_before: data[data.length - 1].at, p_search: q }); setData([...data, ...next]); setMore({ busy: false, done: next.length < 50 }); } catch { setMore({ busy: false, done: false }); } }
  return (
    <>
      <div className="toolbar"><input type="search" aria-label="Search emails" placeholder="Search by name, email address or subject" value={find} onChange={(e) => setFind(e.target.value)} /></div>
      {error && <Notice>{error}</Notice>}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>When</th><th>To</th><th>Subject</th><th>Kind</th><th>Sent by</th><th></th></tr></thead>
        <tbody>
          {data?.map((m) => (
            <tr key={m.id} className="clickrow" onClick={() => setOpen(m)}>
              <td className="nowrap">{when(m.at)}</td>
              <td>{m.to_user ? <a href={'#/users/' + m.to_user} onClick={(e) => e.stopPropagation()}><b>{m.to_name ?? m.to_email}</b></a> : <b>{m.to_email}</b>}{m.to_name && <div className="muted small">{m.to_email}</div>}</td>
              <td className="break">{m.subject}</td>
              <td>{m.auto ? <span className="pill dark">Automatic</span> : m.website_reply ? <span className="pill grey">Website reply</span> : <span className="pill grey">Written</span>}</td>
              <td>{m.by_name ?? '—'}</td>
              <td><span className={'pill ' + (STATUS[m.status]?.[1] ?? '')}>{STATUS[m.status]?.[0] ?? m.status}</span></td>
            </tr>
          ))}
          {!loading && data?.length === 0 && <tr><td colSpan={6} className="empty">{q ? 'No email matches that search.' : 'No emails have been sent yet. Open a person in Users and press “Send an email”.'}</td></tr>}
        </tbody></table></div>
      {data && data.length >= 50 && !more.done && <button className="btn" disabled={more.busy} onClick={older}>{more.busy ? 'Loading…' : 'Show older'}</button>}
      {open && createPortal(
        <div className="veil sheet" onClick={() => setOpen(null)}>
          <div className="dialog wide mailbox readmail" role="dialog" aria-modal="true" aria-label="Email" onClick={(e) => e.stopPropagation()}>
            <header className="mailhead"><span className="tic red"><Icon name="mail" /></span>
              <div><h2>{open.subject}</h2><p className="muted small">To {open.to_name ? `${open.to_name} · ` : ''}{open.to_email} · {when(open.at)}{open.by_name ? ` · by ${open.by_name}` : ''}</p></div>
              <button className="iconbtn" aria-label="Close" onClick={() => setOpen(null)}><Icon name="x" /></button></header>
            <div className="mailscroll">
              {open.status === 'failed' && <Notice>This email was not sent. {open.error}</Notice>}
              {open.status === 'test' && <Notice kind="info">{open.error ?? 'Test: recorded, not sent.'}</Notice>}
              <Preview name={open.to_name} subject={open.subject} message={open.body} button={null} lang={langOf(open.lang)} />
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}

function Texts({ auto, mayEdit }: { auto: boolean; mayEdit: boolean }) {
  const { data, error, reload } = useLoad(() => rpc<Tpl[]>('admin_email_templates_all'), []);
  const [edit, setEdit] = useState<Tpl | 'new' | null>(null); const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [gone, setGone] = useState<Tpl | null>(null); const [busy, setBusy] = useState('');
  const list = (data ?? []).filter((t) => t.auto === auto && t.key !== 'blank');
  async function flip(t: Tpl) {
    setBusy(t.key); setNote(null);
    try { await rpc('admin_email_template_save', { p_key: t.key, p_name: t.name, p_about: t.about, p_subject: t.subject, p_body: t.body, p_button: !!t.button_label, p_active: !t.active });
      setNote({ kind: 'ok', text: `“${t.name}” is now ${t.active ? 'off' : 'on'}.` }); await reload(); } catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy('');
  }
  async function remove() { if (!gone) return; setBusy(gone.key);
    try { await rpc('admin_email_template_remove', { p_key: gone.key }); setNote({ kind: 'ok', text: `Removed “${gone.name}”.` }); await reload(); } catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(''); setGone(null); }
  return (
    <>
      <p className="muted lead">{auto
        ? 'These go out by themselves when someone on the team presses the button on a member’s page. Switch one off and that action stops emailing.'
        : 'When you press “Send an email” on a member’s page, you pick one of these and adjust it. Words in [square brackets] must be replaced by the sender.'}</p>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      {!mayEdit && <Notice kind="info">Your role can read these messages but not change them.</Notice>}
      <div className="textlist">
        {list.map((t) => (
          <div className={'card textcard' + (t.active ? '' : ' off')} key={t.key}>
            <div className="texthead">
              <span className="tic red"><Icon name="mail" /></span>
              <div><h2>{t.name}</h2>{t.about && <p className="muted small">{t.about}</p>}</div>
              {mayEdit
                ? <button type="button" className={'switch' + (t.active ? ' on' : '')} role="switch" aria-checked={t.active} aria-label={(t.active ? 'Switch off ' : 'Switch on ') + t.name} disabled={busy === t.key} onClick={() => flip(t)}><i /></button>
                : <span className={'pill ' + (t.active ? 'ok' : 'grey')}>{t.active ? 'On' : 'Off'}</span>}
            </div>
            <p className="textsubject">{t.subject}</p>
            <p className="textbody">{shown(t.body)}</p>
            <div className="textfoot">
              <span className="muted small grow">{t.key !== 'blank' && <span className="langs">{LANGS.map(([l, n]) => <span key={l} className={'pill ' + (l === 'en' || t.texts?.[l] ? 'ok' : 'grey')} title={l === 'en' || t.texts?.[l] ? n + ': written' : n + ': not written yet, members get the English words'}>{l.toUpperCase()}</span>)}</span>}{t.button_label ? `With an “${t.button_label}” button · ` : ''}Changed {when(t.updated_at)}</span>
              {mayEdit && t.key.startsWith('custom_') && <button className="btn small" onClick={() => setGone(t)}>Remove</button>}
              {mayEdit && <button className="btn small" onClick={() => setEdit(t)}><Icon name="edit" size={14} />Edit</button>}
            </div>
          </div>
        ))}
        {data && list.length === 0 && <p className="muted">Nothing here yet.</p>}
      </div>
      {mayEdit && !auto && <button className="btn primary" onClick={() => setEdit('new')}><Icon name="plus" size={15} />New ready-written message</button>}
      {edit && <TextEditor t={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={(text) => { setEdit(null); setNote({ kind: 'ok', text }); void reload(); }} />}
      {gone && <Confirm title="Remove this message?" confirmLabel="Remove" danger busy={!!busy} onConfirm={remove} onCancel={() => setGone(null)}><p>“{gone.name}” disappears from the list. Emails already sent with it stay in Sent.</p></Confirm>}
    </>
  );
}

function TextEditor({ t, onClose, onSaved }: { t: Tpl | null; onClose: () => void; onSaved: (text: string) => void }) {
  const [name, setName] = useState(t?.name ?? ''); const [about, setAbout] = useState(t?.about ?? '');
  // one draft per language; English is the original, French and Spanish are optional (members fall back to English)
  const [lang, setLang] = useState<Lang>('en');
  const start = (l: Lang) => (l === 'en' ? { subject: t?.subject ?? '', body: t?.body ?? '' } : t?.texts?.[l] ?? { subject: '', body: '' });
  const [drafts, setDrafts] = useState<Record<Lang, { subject: string; body: string }>>({ en: start('en'), fr: start('fr'), es: start('es') });
  const { subject, body } = drafts[lang];
  const setSubject = (v: string) => setDrafts((d) => ({ ...d, [lang]: { ...d[lang], subject: v } })), setBody = (v: string) => setDrafts((d) => ({ ...d, [lang]: { ...d[lang], body: v } }));
  const changed = (l: Lang) => drafts[l].subject.trim() !== start(l).subject.trim() || drafts[l].body.trim() !== start(l).body.trim();
  const emptyOther = lang !== 'en' && !subject.trim() && !body.trim();
  const [button, setButton] = useState(!!t?.button_label); const [busy, setBusy] = useState(false); const [problem, setProblem] = useState(''); const [tab, setTab] = useState<'write' | 'look'>('write');
  const auto = !!t?.auto;
  const used = Object.keys(FILLS).filter((k) => (t?.subject + ' ' + t?.body).includes('{' + k + '}'));
  const lost = emptyOther ? [] : used.filter((k) => !(subject + ' ' + body).includes('{' + k + '}'));
  const bad = (l: Lang): string => { const d = drafts[l]; if (l !== 'en' && !d.subject.trim() && !d.body.trim()) return ''; const n = l === 'en' ? '' : ` (${LANGS.find(([x]) => x === l)?.[1]})`;
    return d.subject.trim().length < 3 ? 'Add a subject' + n + '.' : d.body.trim().length < 10 ? 'Write the message' + n + '.' : auto && /\[[^\]]*\]/.test(d.subject + d.body) ? 'An automatic email can’t have [square brackets]' + n + ': nobody is there to fill them in.' : ''; };
  const why = name.trim().length < 3 ? 'Give it a name.' : bad('en') || bad('fr') || bad('es');
  async function save() { setBusy(true); setProblem('');
    try { // English (and the name, hint and button) only when something there changed; then each other language that changed
      const base = !t || changed('en') || name.trim() !== t.name || about.trim() !== (t.about ?? '') || button !== !!t.button_label;
      const key = base ? await rpc<string>('admin_email_template_save', { p_key: t?.key ?? null, p_name: name, p_about: about, p_subject: drafts.en.subject, p_body: drafts.en.body, p_button: button, p_active: t?.active ?? true }) : t.key;
      for (const l of ['fr', 'es'] as Lang[]) if (changed(l)) await rpc('admin_email_template_save', { p_key: key, p_name: name, p_about: about, p_subject: drafts[l].subject, p_body: drafts[l].body, p_button: button, p_active: t?.active ?? true, p_lang: l });
      onSaved(`Saved “${name.trim()}”. The change is in the audit log.`); }
    catch (e) { setProblem(explain(e)); } setBusy(false); }
  return createPortal(
    <div className="veil sheet" onClick={() => !busy && onClose()}>
      <div className="dialog wide mailbox" role="dialog" aria-modal="true" aria-label="Edit message" onClick={(e) => e.stopPropagation()}>
        <header className="mailhead"><span className="tic red"><Icon name="edit" /></span>
          <div><h2>{t ? t.name : 'New ready-written message'}</h2><p className="muted small">{auto ? 'Automatic email' : 'Ready-written message'}</p></div>
          <button className="iconbtn" aria-label="Close" onClick={onClose} disabled={busy}><Icon name="x" /></button></header>
        <div className="seg mailtabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'write'} onClick={() => setTab('write')}><Icon name="edit" size={14} />Write</button>
          <button type="button" role="tab" aria-selected={tab === 'look'} onClick={() => setTab('look')}><Icon name="mail" size={14} />Preview</button>
        </div>
        <div className={'mailscroll show-' + tab}>
          <div className="mailgrid">
            <div className="mailform">
              {!auto && <><label htmlFor="t-name">Name in the list</label><input id="t-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="For example: Refund answer" />
                <label htmlFor="t-about">When to use it (a short hint for the team)</label><input id="t-about" value={about} maxLength={160} onChange={(e) => setAbout(e.target.value)} /></>}
              <label id="t-lang-label">Language</label>
              <div className="seg langseg" role="group" aria-labelledby="t-lang-label">
                {LANGS.map(([l, n]) => <button type="button" key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{n}{l !== 'en' && !drafts[l].subject.trim() && !drafts[l].body.trim() ? ' · empty' : ''}</button>)}
              </div>
              <p className="muted small">{lang === 'en' ? 'English is the original. Members whose app is in French or Spanish get that version when it is written.' : emptyOther ? `No ${LANGS.find(([l]) => l === lang)?.[1]} version yet: these members get the English words. Write one here, or leave it empty.` : `Sent to members whose app is in ${LANGS.find(([l]) => l === lang)?.[1]}. Empty both boxes to go back to English for them.`}</p>
              {emptyOther && <button type="button" className="btn small" onClick={() => setDrafts((d) => ({ ...d, [lang]: { ...d.en } }))}>Start from the English words</button>}
              <label htmlFor="t-subject">Subject</label><input id="t-subject" value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
              <label htmlFor="t-body">Message</label><textarea id="t-body" rows={9} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
              {auto
                ? used.length > 0 && <div className="fills"><b>Filled in automatically</b>{used.map((k) => <span key={k}><span className="chip">{'{' + k + '}'}</span> {FILLS[k][0]}</span>)}{lost.length > 0 && <span className="warn">You removed {lost.map((k) => '{' + k + '}').join(', ')}: the member will no longer see that detail.</span>}</div>
                : <p className="muted small">Put the parts the sender must write themselves in [square brackets]. “Hi name,” and “The TalkAmigo team” are added automatically.</p>}
              <label className="tellbox"><input type="checkbox" checked={button} onChange={(e) => setButton(e.target.checked)} /><span><b>Show an “Open TalkAmigo” button</b><span className="muted small">A red button that opens the app.</span></span></label>
            </div>
            <div className="maillook"><p className="muted small mailcap">{auto ? 'Preview with example details' : 'Preview'}</p>
              <Preview name="Amira" subject={auto ? example(emptyOther ? drafts.en.subject : subject, lang) : emptyOther ? drafts.en.subject : subject} message={auto ? example(emptyOther ? drafts.en.body : body, lang) : emptyOther ? drafts.en.body : body} button={button ? 'Open TalkAmigo' : null} lang={emptyOther ? 'en' : lang} /></div>
          </div>
        </div>
        <footer className="mailbar">
          {why && <p className="mailwhy"><Icon name="edit" size={13} /> {why}</p>}{problem && <Notice>{problem}</Notice>}
          <div className="row end"><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn primary" onClick={save} disabled={!!why || busy}>{busy ? 'Saving…' : 'Save'}</button></div>
        </footer>
      </div>
    </div>, document.body);
}
