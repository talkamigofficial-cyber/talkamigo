import { useState, type FormEvent } from 'react';
import { permName } from '../words';
import { explain, rpc } from '../api';
import { Confirm, Notice, Page, useLoad, when } from '../ui';

type Staff = { email: string; role: string; active: boolean; linked: boolean; added_at: string; last_seen_at: string | null; me: boolean; display_name: string | null; two_step: boolean };
type Role = { key: string; label: string; about: string; permissions: string[] };
type Change = { email: string; role: string; active: boolean; text: string; danger: boolean };

export function Team() {
  const staff = useLoad(() => rpc<Staff[]>('admin_staff_list'), []);
  const roles = useLoad(() => rpc<Role[]>('admin_roles_list'), []);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('support');
  const [change, setChange] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState('');
  const label = (k: string) => roles.data?.find((r) => r.key === k)?.label ?? k;

  function add(e: FormEvent) {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (staff.data?.some((s) => s.email === em)) return setProblem('That person is already on the list. Change their role in the table below.');
    setChange({ email: em, role, active: true, text: `Give ${em} access as ${label(role)}?`, danger: role === 'owner' });
  }
  async function apply() {
    if (!change) return;
    setBusy(true); setProblem(''); setSaved('');
    try {
      staff.setData(await rpc<Staff[]>('admin_staff_save', { p_email: change.email, p_role: change.role, p_active: change.active }));
      setSaved(`Saved. ${change.email} is ${change.active ? label(change.role) : 'switched off'}.`); setEmail('');
    } catch (e) { setProblem(explain(e)); }
    setBusy(false); setChange(null);
  }

  return (
    <Page title="Team & roles" about="Who can sign in to this site and what they can do. People sign in with the exact email listed here.">
      {(staff.error || roles.error) && <Notice>{staff.error || roles.error}</Notice>}
      {problem && <Notice>{problem}</Notice>}
      {saved && <Notice kind="ok">{saved}</Notice>}
      <form className="card row wrap" onSubmit={add}>
        <div className="grow"><label htmlFor="newemail">Add a team member (email)</label>
          <input id="newemail" type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setProblem(''); }} placeholder="partner@example.com" /></div>
        <div><label htmlFor="newrole">Role</label>
          <select id="newrole" value={role} onChange={(e) => setRole(e.target.value)}>{roles.data?.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div>
        <button className="btn primary">Add</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Person</th><th>Role</th><th>Access</th><th>Last seen</th><th></th></tr></thead>
          <tbody>
            {staff.data?.map((s) => (
              <tr key={s.email} className={s.active ? '' : 'off'}>
                <td><b>{s.display_name ?? s.email}</b>{s.me && <span className="pill grey">You</span>}{s.display_name && <><br /><span className="muted">{s.email}</span></>}</td>
                <td>{s.me ? label(s.role) : (
                  <select aria-label={'Role of ' + s.email} value={s.role} onChange={(e) => setChange({ email: s.email, role: e.target.value, active: s.active,
                    text: `Change ${s.email} from ${label(s.role)} to ${label(e.target.value)}?`, danger: e.target.value === 'owner' })}>
                    {roles.data?.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>)}
                </td>
                <td>{!s.active ? <span className="pill grey">Switched off</span> : s.linked ? <><span className="pill ok">Active</span>{s.two_step ? <span className="pill dark">Two-step on</span> : <span className="pill grey">No two-step</span>}</> : <span className="pill grey">Has not signed in yet</span>}</td>
                <td>{when(s.last_seen_at)}</td>
                <td>{!s.me && s.two_step && <button className="btn small" disabled={busy} onClick={async () => {
                    if (!window.confirm(`Remove two-step sign-in for ${s.email}? They are signed out and can set it up again. Only do this if you are sure it is really them asking.`)) return;
                    setBusy(true); setProblem(''); setSaved('');
                    try { await rpc('admin_two_step_reset', { p_email: s.email }); setSaved(`Two-step sign-in removed for ${s.email}.`); await staff.reload(); } catch (e) { setProblem(explain(e)); }
                    setBusy(false); }}>Reset two-step</button>} {!s.me && (s.active
                  ? <button className="btn small danger" onClick={() => setChange({ email: s.email, role: s.role, active: false, text: `Remove access for ${s.email}? They are locked out at once.`, danger: true })}>Remove access</button>
                  : <button className="btn small" onClick={() => setChange({ email: s.email, role: s.role, active: true, text: `Give access back to ${s.email} as ${label(s.role)}?`, danger: false })}>Give access back</button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>What each role can do</h2>
        {roles.data?.map((r) => (
          <div className="setting" key={r.key}><div><b>{r.label}</b><span className="muted small">{r.about}</span></div>
            <div className="perms">{r.permissions.map((p) => <span className="chip" key={p}>{permName(p)}</span>)}</div></div>
        ))}
      </div>
      {change && <Confirm title="Confirm" confirmLabel="Yes, save" danger={change.danger} busy={busy} onConfirm={apply} onCancel={() => setChange(null)}>
        <p>{change.text}</p>{change.role === 'owner' && change.active && <p className="muted">An owner can do everything, including adding and removing team members.</p>}
        <p className="muted">This is written to the audit log.</p></Confirm>}
    </Page>
  );
}
