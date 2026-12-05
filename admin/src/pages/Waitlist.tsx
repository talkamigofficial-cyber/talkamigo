// Waiting list from the public website: people who asked to hear when TalkAmigo launches.
// Totals for everyone who can open the Website section; email addresses only with the publish or support permission (the server decides).
import { useCallback, useEffect, useState } from 'react';
import { can, explain, rpc, type Me } from '../api';
import { Confirm, Notice, Stat, num, useLoad, when } from '../ui';

type Row = { id: string; email: string; platform: string | null; learning: string | null; country: string | null; locale: string | null; source: string | null; created_at: string };
type Data = { total: number; last_7_days: number; emails_shown: boolean; by_platform: Record<string, number>; by_learning: Record<string, number>; by_country: Record<string, number>; by_locale: Record<string, number>; rows: Row[] };
const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', both: 'Both' };
const top = (o: Record<string, number>, n = 6) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const csvCell = (v: string | null) => { const s = v ?? ''; return /^[=+\-@]/.test(s) || /[",\n]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };

export function Waitlist({ me }: { me: Me }) {
  const { data, error, loading, reload, setData } = useLoad(() => rpc<Data>('admin_waitlist', { p_rows: 200 }), []);
  const [note, setNote] = useState(''); const [gone, setGone] = useState<Row | null>(null); const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<Date | null>(null);
  useEffect(() => { if (data) setAt(new Date()); }, [data]);
  // Quiet refresh: every 30 seconds while this tab is on screen, and when you come back to it. A failed quiet refresh keeps what is shown.
  const quiet = useCallback(() => { if (document.hidden) return; rpc<Data>('admin_waitlist', { p_rows: 200 }).then(setData).catch(() => {}); }, [setData]);
  useEffect(() => {
    if (gone) return;                                        // never change the list under an open "Remove?" question
    const t = window.setInterval(quiet, 30000); document.addEventListener('visibilitychange', quiet);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', quiet); };
  }, [quiet, gone]);
  const mayAct = can(me, 'website.publish') || can(me, 'support.act');
  async function exportAll() {
    setNote('');
    try {
      const all = await rpc<Data>('admin_waitlist', { p_rows: 20000 });     // the server writes this export to the audit log
      const csv = ['email,phone,learning,country,site_language,source,joined', ...all.rows.map((r) => [r.email, PLATFORM[r.platform ?? ''] ?? '', r.learning, r.country, r.locale, r.source, r.created_at].map(csvCell).join(','))].join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'talkamigo-waiting-list.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { setNote(explain(e)); }
  }
  async function remove() { if (!gone) return; setBusy(true); try { await rpc('admin_waitlist_remove', { p_id: gone.id }); } catch (e) { setNote(explain(e)); } setBusy(false); setGone(null); void reload(); }
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice>{note}</Notice>}
      {data && (
        <>
          <div className="tiles"><Stat label="On the waiting list" value={num(data.total)} /><Stat label="Joined in the last 7 days" value={num(data.last_7_days)} />
            <Stat label="iPhone / Android" value={`${num((data.by_platform.ios ?? 0) + (data.by_platform.both ?? 0))} / ${num((data.by_platform.android ?? 0) + (data.by_platform.both ?? 0))}`} /></div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
            {([['Want to learn', data.by_learning], ['Country', data.by_country], ['Site language', data.by_locale]] as const).map(([label, o]) => (
              <div key={label}><b>{label}</b>{top(o).map(([k, n]) => <div key={k} className="small">{k} · {num(n)}</div>)}{Object.keys(o).length === 0 && <div className="small muted">Nothing yet</div>}</div>))}
          </div>
          <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}><button className="btn small" disabled={loading} onClick={() => void reload()}>Refresh</button>
            {data.emails_shown && data.total > 0 && <button className="btn small" onClick={exportAll}>Download the list (CSV)</button>}
            <span className="muted small" aria-live="off">{at ? `Updated ${at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · refreshes by itself every 30 seconds` : ''}</span></div>
          {!data.emails_shown && <Notice kind="info">Your role sees totals only. Email addresses are shown to people who may publish the website or handle support.</Notice>}
        </>)}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>Email</th><th>Phone</th><th>Wants to learn</th><th>Country</th><th>Site language</th><th>Came from</th><th>Joined</th><th></th></tr></thead>
        <tbody>
          {data?.rows.map((r) => <tr key={r.id}><td className="break">{r.email}</td><td>{PLATFORM[r.platform ?? ''] ?? '–'}</td><td>{r.learning ?? '–'}</td><td>{r.country ?? '–'}</td><td>{r.locale ?? '–'}</td><td className="break">{r.source ?? '–'}</td><td>{when(r.created_at)}</td>
            <td>{mayAct && <button className="btn small" onClick={() => setGone(r)}>Remove</button>}</td></tr>)}
          {!loading && data?.rows.length === 0 && <tr><td colSpan={8} className="empty">Nobody has joined yet.</td></tr>}
        </tbody></table></div>
      <p className="muted small">The newest 200 are shown. People join from the website's “Join the waitlist” form after ticking that we may email them about the launch. Removing someone deletes their entry for good.</p>
      {gone && <Confirm title="Remove from the waiting list?" confirmLabel="Remove" danger busy={busy} onConfirm={remove} onCancel={() => setGone(null)}>{gone.email} will be deleted from the list and will not be emailed about the launch.</Confirm>}
    </>
  );
}
