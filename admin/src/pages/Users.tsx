import { useEffect, useState } from 'react';
import { rpc } from '../api';
import { Notice, Page, useLoad, when } from '../ui';

type Row = { id: string; email: string | null; created_at: string; last_sign_in_at: string | null; username: string | null; display_name: string | null;
  country_code: string | null; plan: string | null; is_teacher: boolean; signup_done: boolean; role: string; suspended: boolean };
const SIZE = 25;

export function Users() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => { setSearch(typed); setPage(0); }, 300); return () => window.clearTimeout(t); }, [typed]);
  const { data, error, loading } = useLoad(() => rpc<{ total: number; rows: Row[] }>('admin_users', { p_search: search, p_limit: SIZE, p_offset: page * SIZE }), [search, page]);
  const total = data?.total ?? 0;
  return (
    <Page title="Users" about="Every account, newest first. Open a person to see their details and act on the account.">
      <input type="search" aria-label="Search users" placeholder="Search by email, @username or name" value={typed} onChange={(e) => setTyped(e.target.value)} />
      {error && <Notice>{error}</Notice>}
      <div className="tablewrap" aria-busy={loading}>
        <table>
          <thead><tr><th>Person</th><th>Email</th><th>Country</th><th>Plan</th><th>Status</th><th>Joined</th><th>Last sign-in</th></tr></thead>
          <tbody>
            {data?.rows.map((u) => (
              <tr key={u.id}>
                <td><a href={'#/users/' + u.id}><b>{u.display_name ?? (u.email ? 'Open' : '—')}</b>{u.username && <span className="muted"> @{u.username}</span>}</a></td>
                <td>{u.email ?? '—'}</td>
                <td>{u.country_code ?? '—'}</td>
                <td>{u.plan ?? '—'}</td>
                <td>
                  {u.suspended && <span className="pill">Suspended</span>}
                  {!u.signup_done && <span className="pill grey">Sign-up not finished</span>}
                  {u.is_teacher && <span className="pill">Teacher</span>}
                  {u.role !== 'user' && <span className="pill dark">Team</span>}
                  {u.signup_done && !u.is_teacher && u.role === 'user' && <span className="muted">Member</span>}
                </td>
                <td>{when(u.created_at)}</td>
                <td>{when(u.last_sign_in_at)}</td>
              </tr>
            ))}
            {!loading && data && data.rows.length === 0 && <tr><td colSpan={7} className="empty">{search ? 'Nobody matches that search.' : 'No accounts yet.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row between">
        <span className="muted">{total === 0 ? '' : `${page * SIZE + 1}–${Math.min(total, (page + 1) * SIZE)} of ${total}`}</span>
        <div className="row">
          <button className="btn small" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn small" disabled={(page + 1) * SIZE >= total || loading} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </Page>
  );
}
