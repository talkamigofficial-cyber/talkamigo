// One person: who they are, their status, their money (finance roles only) and everything the team has done to the account.
import { useState } from 'react';
import { can, explain, rpc, type Me } from '../api';
import { Confirm, Notice, Page, num, money, useLoad, when } from '../ui';
import { EmailBox, LANGS, SentEmails, actionEmail, langOf, lengthWords } from '../email';
import { Icon } from '../icons';
import { Change, actionName, cap, countryName, languageName, moveName, signInName } from '../words';

type Detail = {
  id: string; email: string | null; created_at: string; last_sign_in_at: string | null; email_confirmed: boolean; sign_in_with: string[]; banned_until: string | null; is_staff: boolean; app_lang?: string;
  profile: null | { username: string | null; display_name: string | null; country_code: string | null; city: string | null; bio: string | null; gender: string | null; plan: string;
    is_teacher: boolean; signup_done: boolean; suspended: boolean; interests: string[] | null; time_zone: string | null; age: number | null };
  languages: { code: string; kind: string; level: string | null }[];
  suspensions: { reason: string; until: string | null; created_at: string; lifted_at: string | null; lift_note: string | null; by: string | null; active: boolean }[];
  history: { at: string; action: string; who: string | null; after: unknown }[];
  money: null | { coins: number; diamonds: number; diamonds_on_hold: number; cash_outs: number; teacher_owed: number;
    payout_account: null | { ready: boolean; details_submitted: boolean; country: string | null; interval: string | null };
    ledger: { created_at: string; currency: string; amount: number; kind: string; ref: string | null }[] };
};
type Ask = { kind: 'suspend' | 'unsuspend' | 'plan' | 'teacher'; value?: string };
const PLAN_NAMES: Record<string, string> = { standard: 'Standard (free)', plus: 'Plus', infinity: 'Infinity' };
const PLANS: Record<string, string> = { standard: 'Standard (free)', plus: 'Plus', infinity: 'Infinity' };

export function UserDetail({ me, id }: { me: Me; id: string }) {
  const { data: u, error, loading, reload } = useLoad(() => rpc<Detail>('admin_user', { p_id: id }), [id]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('7');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const maySuspend = can(me, 'users.write') || can(me, 'moderation.act');
  const mayEdit = can(me, 'users.write');
  const mayEmail = can(me, 'support.act') || can(me, 'users.write') || can(me, 'moderation.act');
  const [writing, setWriting] = useState(false); const [stamp, setStamp] = useState(0); const [tell, setTell] = useState(true);

  const lang = langOf(u?.app_lang), langName = LANGS.find(([l]) => l === lang)?.[1] ?? 'English';

  async function run() {
    if (!ask || !u) return;
    setBusy(true); setNote(null);
    try {
      if (ask.kind === 'suspend') await rpc('admin_user_suspend', { p_id: id, p_reason: reason, p_days: days === 'forever' ? null : Number(days) });
      else if (ask.kind === 'unsuspend') await rpc('admin_user_unsuspend', { p_id: id, p_note: reason });
      else await rpc('admin_user_set', { p_id: id, p_field: ask.kind === 'plan' ? 'plan' : 'is_teacher', p_value: ask.value, p_reason: reason });
      // the member is told by email (the action itself is already saved, whatever happens to the email)
      let mail = '';
      if (tell && mayEmail && u.email) {
        try {
          let sent: unknown = null;
          if (ask.kind === 'suspend') sent = await actionEmail(id, 'auto_suspended', { length: lengthWords(days, lang), reason: reason.trim() }, lang);
          else if (ask.kind === 'unsuspend') sent = await actionEmail(id, 'auto_unsuspended', {}, lang);
          else if (ask.kind === 'plan') sent = await actionEmail(id, 'auto_plan', { plan: PLAN_NAMES[ask.value ?? ''] ?? ask.value ?? '' }, lang);
          else sent = await actionEmail(id, ask.value === 'true' ? 'auto_teacher_on' : 'auto_teacher_off', {}, lang);
          mail = sent ? ` An email was sent to ${u.email}.` : ' No email was sent: the automatic email for this is switched off (Emails page).';
        } catch (e) { mail = ' But the email could not be sent: ' + explain(e) + ' You can send one with “Send an email”.'; }
      }
      setNote({ kind: mail.startsWith(' But') ? 'error' : 'ok', text: 'Saved. It is recorded in the audit log.' + mail });
      setStamp((n) => n + 1);
    } catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(false); setAsk(null); setReason(''); setTell(true); void reload();
  }
  const back = <a className="btn small" href="#/users">‹ All users</a>;
  if (error) return <Page title="User" actions={back}><Notice>{error}</Notice></Page>;
  if (loading && !u) return <Page title="User" actions={back}><p className="muted">Loading…</p></Page>;
  if (!u) return null;
  const p = u.profile;
  const active = u.suspensions.find((s) => s.active);
  const close = () => { setAsk(null); setReason(''); setTell(true); };
  const SUBJECT: Record<string, string> = { suspend: 'Your TalkAmigo account has been suspended', unsuspend: 'Your TalkAmigo account is active again', plan: 'Your TalkAmigo plan has changed',
    teacher: ask?.value === 'true' ? 'You’re a TalkAmigo teacher' : 'A change to your TalkAmigo teacher status' };
  const why = (
    <>
      <label htmlFor="why">{ask?.kind === 'suspend' ? `Reason (the member reads this in their email${lang === 'en' ? '' : ': write it in ' + langName})` : 'Reason (only the team sees this, in the audit log)'}</label>
      <input id="why" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} autoFocus />
      {mayEmail && (u?.email
        ? <label className="tellbox"><input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} /><span><b>Email them about this</b><span className="muted small">“{ask ? SUBJECT[ask.kind] : ''}” goes to {u.email}{lang === 'en' ? '' : `, in ${langName} (their app language)`}</span></span></label>
        : <p className="muted small">This person has no email address, so no email will be sent.</p>)}
    </>
  );
  return (
    <Page title={p?.display_name ?? u.email ?? 'User'} about={p?.username ? '@' + p.username : 'Sign-up not finished'} actions={back}>
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {active && <Notice>Suspended {active.until ? 'until ' + when(active.until) : 'until the team lifts it'}: {active.reason}</Notice>}
      <div className="cols">
        <div className="card">
          <h2>Account</h2>
          <dl>
            <dt>Email</dt><dd>{u.email ?? '—'} {u.email_confirmed ? <span className="pill ok">Confirmed</span> : <span className="pill grey">Not confirmed</span>}</dd>
            <dt>Signs in with</dt><dd>{u.sign_in_with.map(signInName).join(', ') || '—'}</dd>
            <dt>Joined</dt><dd>{when(u.created_at)}</dd>
            <dt>Last sign-in</dt><dd>{when(u.last_sign_in_at)}</dd>
            <dt>Status</dt><dd>
              {u.is_staff && <span className="pill dark">Team</span>}
              {!p?.signup_done && <span className="pill grey">Sign-up not finished</span>}
              {p?.is_teacher && <span className="pill">Teacher</span>}
              {active ? <span className="pill">Suspended</span> : p?.signup_done && <span className="pill ok">Active</span>}
            </dd>
            <dt>Plan</dt><dd>{p ? PLANS[p.plan] ?? p.plan : '—'}</dd>
          </dl>
          {(maySuspend || mayEdit || mayEmail) && (
            <div className="row wrap">
              {mayEmail && u.email && <button className="btn small primary" onClick={() => { setNote(null); setWriting(true); }}><Icon name="mail" size={14} />Send an email</button>}
              {maySuspend && !u.is_staff && (active
                ? <button className="btn small" onClick={() => setAsk({ kind: 'unsuspend' })}>Lift suspension</button>
                : <button className="btn small danger" onClick={() => setAsk({ kind: 'suspend' })}>Suspend account</button>)}
              {mayEdit && p?.signup_done && <button className="btn small" onClick={() => setAsk({ kind: 'plan', value: p.plan === 'standard' ? 'plus' : 'standard' })}>Change plan</button>}
              {mayEdit && p?.signup_done && <button className="btn small" onClick={() => setAsk({ kind: 'teacher', value: String(!p.is_teacher) })}>{p.is_teacher ? 'Remove teacher status' : 'Make a teacher'}</button>}
            </div>
          )}
          {u.is_staff && maySuspend && <p className="muted small">Team members can't be suspended here. Remove their access in Team & roles first.</p>}
        </div>
        <div className="card">
          <h2>Profile</h2>
          {!p ? <p className="muted">No profile yet.</p> : (
            <dl>
              <dt>Country</dt><dd>{countryName(p.country_code)}{p.city ? ' · ' + p.city : ''}</dd>
              <dt>Age</dt><dd>{p.age ?? '—'}</dd>
              <dt>Gender</dt><dd>{cap(p.gender)}</dd>
              <dt>Time zone</dt><dd>{p.time_zone ?? '—'}</dd>
              <dt>Speaks</dt><dd>{u.languages.filter((l) => l.kind === 'native').map((l) => languageName(l.code)).join(', ') || '—'}</dd>
              <dt>Learning</dt><dd>{u.languages.filter((l) => l.kind !== 'native').map((l) => languageName(l.code) + (l.level ? ' ' + l.level : '')).join(', ') || '—'}</dd>
              <dt>Interests</dt><dd>{p.interests?.join(', ') || '—'}</dd>
              <dt>About</dt><dd>{p.bio || '—'}</dd>
            </dl>
          )}
        </div>
      </div>
      {u.money && (
        <>
          <h2>Money</h2>
          <div className="tiles">
            <div className="tile"><span className="num">{num(u.money.coins)}</span><span className="muted">Coins</span></div>
            <div className="tile"><span className="num">{num(u.money.diamonds)}</span><span className="muted">Diamonds · {num(u.money.diamonds_on_hold)} on hold</span></div>
            <div className="tile"><span className="num">{money(u.money.teacher_owed, 'eur')}</span><span className="muted">Teacher earnings owed</span></div>
            <div className="tile"><span className="num">{u.money.payout_account ? (u.money.payout_account.ready ? 'Ready' : 'Not finished') : 'None'}</span><span className="muted">Payout account{u.money.payout_account?.country ? ' · ' + countryName(u.money.payout_account.country) : ''}</span></div>
          </div>
          <div className="tablewrap"><table>
            <thead><tr><th>When</th><th>What happened</th><th>Amount</th></tr></thead>
            <tbody>
              {u.money.ledger.map((t, i) => <tr key={i}><td>{when(t.created_at)}</td><td>{moveName(t.kind)}</td><td><b>{t.amount > 0 ? '+' : ''}{num(t.amount)}</b> {cap(t.currency)}</td></tr>)}
              {u.money.ledger.length === 0 && <tr><td colSpan={3} className="empty">No Coins or Diamonds have moved on this account.</td></tr>}
            </tbody></table></div>
        </>
      )}
      <h2>Suspensions</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>When</th><th>Reason</th><th>Until</th><th>By</th><th>Lifted</th></tr></thead>
        <tbody>
          {u.suspensions.map((s, i) => <tr key={i}><td>{when(s.created_at)}</td><td>{s.reason}</td><td>{s.until ? when(s.until) : 'Until lifted'}</td><td>{s.by ?? '—'}</td><td>{s.lifted_at ? when(s.lifted_at) + (s.lift_note ? ' · ' + s.lift_note : '') : s.active ? 'Still active' : 'Ran out'}</td></tr>)}
          {u.suspensions.length === 0 && <tr><td colSpan={5} className="empty">Never suspended.</td></tr>}
        </tbody></table></div>
      <h2>Team actions on this account</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>When</th><th>Action</th><th>By</th><th>Details</th></tr></thead>
        <tbody>
          {u.history.map((h, i) => <tr key={i}><td>{when(h.at)}</td><td><b>{actionName(h.action)}</b></td><td>{h.who ?? '—'}</td><td className="small"><Change action={h.action} target={null} before={null} after={h.after} /></td></tr>)}
          {u.history.length === 0 && <tr><td colSpan={4} className="empty">Nothing yet.</td></tr>}
        </tbody></table></div>

      <SentEmails user={id} stamp={stamp} />
      {ask?.kind === 'suspend' && (
        <Confirm title="Suspend this account?" confirmLabel="Suspend" danger busy={busy} onCancel={close} onConfirm={run}>
          <p>They are signed out everywhere, can't sign in, and disappear from other people's lists. Their Coins and Diamonds are kept.</p>
          <label htmlFor="days">For how long</label>
          <select id="days" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="forever">Until the team lifts it</option>
          </select>
          {why}
        </Confirm>
      )}
      {ask?.kind === 'unsuspend' && <Confirm title="Lift the suspension?" confirmLabel="Lift suspension" busy={busy} onCancel={close} onConfirm={run}><p>They can sign in again straight away.</p>{why}</Confirm>}
      {ask?.kind === 'plan' && (
        <Confirm title="Change plan" confirmLabel="Save plan" busy={busy} onCancel={close} onConfirm={run}>
          <p>This sets the plan by hand, without a purchase. Use it for goodwill gestures or fixes only.</p>
          <label htmlFor="plan">Plan</label>
          <select id="plan" value={ask.value} onChange={(e) => setAsk({ kind: 'plan', value: e.target.value })}>
            {Object.entries(PLANS).map(([k, l]) => <option key={k} value={k} disabled={k === p?.plan}>{l}{k === p?.plan ? ' (current)' : ''}</option>)}
          </select>
          {why}
        </Confirm>
      )}
      {ask?.kind === 'teacher' && (
        <Confirm title={ask.value === 'true' ? 'Make this person a teacher?' : 'Remove teacher status?'} confirmLabel="Save" danger={ask.value !== 'true'} busy={busy} onCancel={close} onConfirm={run}>
          <p>{ask.value === 'true' ? 'They get the teacher badge and can give paid lessons. Only do this after checking their identity and experience.' : 'They lose the teacher badge and can no longer give paid lessons. Money already earned stays owed to them.'}</p>
          {why}
        </Confirm>
      )}
      {writing && u.email && <EmailBox to={{ user: id, name: p?.display_name ?? null, email: u.email, lang, start: !p?.signup_done ? 'finish_signup' : active ? 'suspended' : undefined }}
        onClose={() => setWriting(false)} onSent={(text) => { setWriting(false); setNote({ kind: 'ok', text }); setStamp((n) => n + 1); void reload(); }} />}
    </Page>
  );
}
