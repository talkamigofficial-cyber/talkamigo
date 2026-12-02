// Moderation queue: what people report in the app. Danger and under-age reports come first.
import { useState } from 'react';
import { can, explain, rpc, type Me } from '../api';
import { Confirm, Notice, Page, useLoad, when } from '../ui';

type Report = { id: string; target_kind: string; target_id: string; target_user: string | null; reason: string; note: string | null; evidence: unknown; severity: number; status: string;
  decision: string | null; created_at: string; decided_at: string | null; reporter_name: string | null; reporter_username: string | null; reporter_id: string | null;
  target_name: string | null; target_username: string | null; target_suspended: boolean; other_reports: number; decided_by: string | null };
const REASONS: Record<string, string> = { spam: 'Spam', harassment: 'Harassment or bullying', hate: 'Hate speech', nudity: 'Nudity or sexual content', violence: 'Violence', scam: 'Scam or fraud',
  underage: 'Someone under 18', danger: 'Someone may be in danger', other: 'Something else' };
const TABS = [['open', 'Waiting'], ['actioned', 'Action taken'], ['dismissed', 'No action']] as const;

export function Reports({ me }: { me: Me }) {
  const [tab, setTab] = useState<string>('open');
  const { data, error, loading, reload } = useLoad(() => rpc<Report[]>('admin_reports', { p_status: tab }), [tab]);
  const [ask, setAsk] = useState<{ r: Report; status: 'actioned' | 'dismissed' } | null>(null);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const act = can(me, 'moderation.act');
  async function decide() {
    if (!ask) return; setBusy(true); setNote(null);
    try { await rpc('admin_report_decide', { p_id: ask.r.id, p_status: ask.status, p_decision: why }); setNote({ kind: 'ok', text: 'Decision saved. The reporter can see the status in the app.' }); }
    catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(false); setAsk(null); setWhy(''); void reload();
  }
  return (
    <Page title="Reports" about="What people report in the app, most urgent first. Suspend an account from the person's page, then record your decision here.">
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      <Notice kind="info">The app on people's phones is still the prototype, so it does not send reports here yet. The server side is ready and tested; reports will arrive as soon as the Report button is built in the real app.</Notice>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>Reported</th><th>Why</th><th>About</th><th>By</th><th>When</th><th>{tab === 'open' ? 'Decision' : 'Outcome'}</th></tr></thead>
        <tbody>
          {data?.map((r) => (
            <tr key={r.id}>
              <td>{r.severity === 1 && <span className="pill">Urgent</span>}<b>{r.target_kind}</b>{r.note && <div className="small break">“{r.note}”</div>}
                {r.evidence != null && <details className="small"><summary>What was sent with the report</summary><pre className="break">{JSON.stringify(r.evidence, null, 1)}</pre></details>}</td>
              <td>{REASONS[r.reason] ?? r.reason}</td>
              <td>{r.target_user ? <a href={'#/users/' + r.target_user}><b>{r.target_name ?? 'Open account'}</b>{r.target_username && <span className="muted"> @{r.target_username}</span>}</a> : '—'}
                {r.target_suspended && <span className="pill">Suspended</span>}{r.other_reports > 0 && <div className="muted small">{r.other_reports} other report{r.other_reports === 1 ? '' : 's'}</div>}</td>
              <td>{r.reporter_id ? <a href={'#/users/' + r.reporter_id}>{r.reporter_name ?? 'Open account'}</a> : 'Deleted account'}</td>
              <td>{when(r.created_at)}</td>
              <td>{tab !== 'open' ? <span className="small">{r.decision}<div className="muted">{r.decided_by} · {when(r.decided_at)}</div></span> : !act ? '—' : (
                <div className="row"><button className="btn small primary" onClick={() => setAsk({ r, status: 'actioned' })}>Action taken</button><button className="btn small" onClick={() => setAsk({ r, status: 'dismissed' })}>No action</button></div>)}</td>
            </tr>))}
          {!loading && data?.length === 0 && <tr><td colSpan={6} className="empty">{tab === 'open' ? 'No report is waiting.' : 'Nothing here yet.'}</td></tr>}
        </tbody></table></div>
      {ask && (
        <Confirm title={ask.status === 'actioned' ? 'Record the action taken' : 'Close with no action'} confirmLabel="Save decision" busy={busy} onCancel={() => { setAsk(null); setWhy(''); }} onConfirm={decide}>
          <p>{ask.status === 'actioned' ? 'Write what was done (for example: content removed, account suspended for 7 days) and which rule was broken.' : 'Write why no rule was broken.'}</p>
          <label htmlFor="why">Decision (kept in the audit log)</label>
          <input id="why" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} autoFocus />
        </Confirm>
      )}
    </Page>
  );
}
