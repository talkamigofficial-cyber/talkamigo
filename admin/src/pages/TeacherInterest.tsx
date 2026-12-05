// "I'd like to teach" notes from the website's Teachers page. This is not the teacher application (that happens in the app, with identity
// and payout checks): only people to email when applications open. Names, emails and notes are shown only with the publish or support permission.
import { useCallback, useEffect, useState } from 'react';
import { can, explain, rpc, type Me } from '../api';
import { Confirm, Notice, Stat, num, useLoad, when } from '../ui';

type Row = { id: string; name: string; email: string; teaches: string; experience: string | null; country: string | null; note: string | null; locale: string | null; status: string; created_at: string };
type Data = { total: number; new: number; last_7_days: number; details_shown: boolean; rows: Row[] };
const EXP: Record<string, string> = { none: 'None yet', under1: 'Less than a year', '1to3': '1 to 3 years', over3: 'More than 3 years' };
const STATUS: [string, string][] = [['new', 'New'], ['contacted', 'Contacted'], ['closed', 'Closed']];

export function TeacherInterest({ me }: { me: Me }) {
  const { data, error, loading, reload, setData } = useLoad(() => rpc<Data>('admin_teacher_interest', { p_rows: 200 }), []);
  const [note, setNote] = useState(''); const [gone, setGone] = useState<Row | null>(null); const [busy, setBusy] = useState(false);
  const mayAct = can(me, 'website.publish') || can(me, 'support.act');
  const quiet = useCallback(() => { if (document.hidden) return; rpc<Data>('admin_teacher_interest', { p_rows: 200 }).then(setData).catch(() => {}); }, [setData]);
  useEffect(() => { if (gone || busy) return; const t = window.setInterval(quiet, 30000); return () => window.clearInterval(t); }, [quiet, gone, busy]);
  async function setStatus(r: Row, status: string) { setBusy(true); setNote(''); try { await rpc('admin_teacher_interest_set', { p_id: r.id, p_status: status }); } catch (e) { setNote(explain(e)); } setBusy(false); void reload(); }
  async function remove() { if (!gone) return; setBusy(true); try { await rpc('admin_teacher_interest_remove', { p_id: gone.id }); } catch (e) { setNote(explain(e)); } setBusy(false); setGone(null); void reload(); }
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice>{note}</Notice>}
      {data && (
        <>
          <div className="tiles"><Stat label="Would like to teach" value={num(data.total)} /><Stat label="Not contacted yet" value={num(data.new)} /><Stat label="Arrived in the last 7 days" value={num(data.last_7_days)} /></div>
          <div className="row"><button className="btn small" disabled={loading} onClick={() => void reload()}>Refresh</button></div>
          {!data.details_shown && <Notice kind="info">Your role sees totals only. Names, emails and notes are shown to people who may publish the website or handle support.</Notice>}
        </>)}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>Name</th><th>Email</th><th>Teaches</th><th>Experience</th><th>Country</th><th>Their note</th><th>Arrived</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {data?.rows.map((r) => <tr key={r.id}><td className="break">{r.name}</td><td className="break">{r.email}</td><td className="break">{r.teaches}</td><td>{EXP[r.experience ?? ''] ?? '–'}</td><td>{r.country ?? '–'}</td>
            <td className="break">{r.note ?? '–'}</td><td>{when(r.created_at)}</td>
            <td>{mayAct ? <select aria-label={`Status for ${r.name}`} value={r.status} disabled={busy} onChange={(e) => void setStatus(r, e.target.value)}>{STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : (STATUS.find(([k]) => k === r.status)?.[1] ?? r.status)}</td>
            <td>{mayAct && <button className="btn small" onClick={() => setGone(r)}>Remove</button>}</td></tr>)}
          {!loading && data?.rows.length === 0 && <tr><td colSpan={9} className="empty">Nobody has written yet.</td></tr>}
        </tbody></table></div>
      <p className="muted small">The newest 200 are shown. People write from the website's Teachers page after ticking that we may email them when teacher applications open. They were told this is not the application itself. Status changes and removals are written to the audit log; removing someone deletes their details for good.</p>
      {gone && <Confirm title="Remove this person?" confirmLabel="Remove" danger busy={busy} onConfirm={remove} onCancel={() => setGone(null)}>{gone.email} will be deleted and will not be emailed when teacher applications open.</Confirm>}
    </>
  );
}
