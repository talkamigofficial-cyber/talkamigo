import { useState } from 'react';
import { explain, rpc } from '../api';
import { Notice, Page, useLoad, when } from '../ui';
import { Change, actionName, targetName } from '../words';

type Line = { id: number; at: string; actor_kind: string; action: string; target: string | null; before: unknown; after: unknown; actor_name: string | null };
const FILTERS: [string, string][] = [['', 'Everything'], ['admin.', 'Sign-ins'], ['staff.', 'Team changes'], ['app_config.', 'Settings'], ['profile.', 'Account powers'], ['cash_outs.', 'Cash-outs'], ['teacher_payouts.', 'Teacher payouts'], ['user.', 'Suspensions'], ['report.', 'Reports'], ['website.', 'Website'], ['email.', 'Emails'], ['gifts.', 'Gifts'], ['coin_packs.', 'Coin packs'], ['plans.', 'Plans']];
const WHO: Record<string, string> = { server: 'Server', team: 'Team', user: 'User' };

export function Audit() {
  const [filter, setFilter] = useState('');
  const [more, setMore] = useState({ busy: false, done: false, error: '' });
  const { data, error, loading, setData } = useLoad(async () => {
    setMore({ busy: false, done: false, error: '' });
    return rpc<Line[]>('admin_audit', { p_limit: 50, p_action: filter });
  }, [filter]);

  async function older() {
    if (!data?.length) return;
    setMore({ busy: true, done: false, error: '' });
    try {
      const next = await rpc<Line[]>('admin_audit', { p_limit: 50, p_before: data[data.length - 1].id, p_action: filter });
      setData([...data, ...next]); setMore({ busy: false, done: next.length < 50, error: '' });
    } catch (e) { setMore({ busy: false, done: false, error: explain(e) }); }
  }

  return (
    <Page title="Audit log" about="Every team action, settings change and money status change. Written by the database itself; nobody can edit or delete it."
      actions={<select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value)}>{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}>
      {(error || more.error) && <Notice>{error || more.error}</Notice>}
      <div className="tablewrap" aria-busy={loading}>
        <table>
          <thead><tr><th>When</th><th>Who</th><th>What happened</th><th>About</th><th>Details</th></tr></thead>
          <tbody>
            {data?.map((l) => (
              <tr key={l.id}>
                <td className="nowrap">{when(l.at)}</td>
                <td>{l.actor_name ?? WHO[l.actor_kind] ?? l.actor_kind}{l.actor_name && <span className="muted"> · {WHO[l.actor_kind]}</span>}</td>
                <td><b>{actionName(l.action)}</b></td>
                <td className="break">{targetName(l.action, l.target)}</td>
                <td className="break"><Change action={l.action} target={l.target} before={l.before} after={l.after} /></td>
              </tr>
            ))}
            {!loading && data?.length === 0 && <tr><td colSpan={5} className="empty">Nothing recorded for this filter yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {data && data.length >= 50 && !more.done && <button className="btn" disabled={more.busy} onClick={older}>{more.busy ? 'Loading…' : 'Show older'}</button>}
    </Page>
  );
}
