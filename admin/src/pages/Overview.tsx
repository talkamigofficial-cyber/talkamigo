import { can, rpc, type Me } from '../api';
import { Notice, Page, useLoad } from '../ui';

type Numbers = { accounts: number; finished_signups: number; new_7d: number; teachers: number; plus_infinity: number; cashouts_waiting: number | null; team: number; test_payments_on: boolean };

export function Overview({ me }: { me: Me }) {
  const { data, error, loading } = useLoad(() => rpc<Numbers>('admin_overview'), []);
  // what is waiting for someone on the team (each only asked for if this role may see it)
  const todo = useLoad(async () => {
    const out: [string, number, string][] = [];
    if (can(me, 'moderation.read')) out.push(['Reports waiting', (await rpc<unknown[]>('admin_reports', { p_status: 'open' })).length, '#/reports']);
    if (can(me, 'money.read')) out.push(['Cash-outs to decide', (await rpc<{ status: string }[]>('admin_cashouts', { p_open_only: true })).filter((c) => c.status !== 'sending').length, '#/money']);
    if (can(me, 'website.read')) {
      const w = await rpc<{ new_enquiries: number | null; items: { changed: boolean; live: boolean }[] }>('admin_site_list');
      if (w.new_enquiries !== null) out.push(['New website enquiries', w.new_enquiries, '#/website']);
      out.push(['Website drafts not published', w.items.filter((i) => i.changed).length, '#/website']);
    }
    return out;
  }, []);
  const tiles: [string, number | null | undefined, string][] = [
    ['Accounts', data?.accounts, 'Everyone who has confirmed an email or Google sign-in'],
    ['Finished sign-up', data?.finished_signups, 'Accounts with a complete profile'],
    ['New in 7 days', data?.new_7d, 'Accounts created in the last 7 days'],
    ['Teachers', data?.teachers, 'Approved teacher accounts'],
    ['Plus / Infinity', data?.plus_infinity, 'Accounts on a paid plan'],
    ['Team members', data?.team, 'People with access to this site'],
  ];
  if (can(me, 'money.read')) tiles.push(['Cash-outs waiting', data?.cashouts_waiting, 'Requested, in review or being sent']);
  return (
    <Page title="Overview" about="Live numbers from the TalkAmigo backend.">
      {error && <Notice>{error}</Notice>}
      {data?.test_payments_on && <Notice kind="info">Test payments are switched on: lesson sales and payouts use fake money.</Notice>}
      <div className="tiles" aria-busy={loading}>
        {tiles.map(([label, n, about]) => (
          <div className="tile" key={label} title={about}><span className="num">{loading ? '…' : n ?? '—'}</span><span className="muted">{label}</span></div>
        ))}
      </div>
      {todo.data && todo.data.length > 0 && (
        <>
          <h2>Waiting for the team</h2>
          <div className="tiles">
            {todo.data.map(([label, n, href]) => <a className="tile link" key={label} href={href}><span className="num">{n}</span><span className="muted">{label}</span></a>)}
          </div>
        </>
      )}
      {todo.error && <Notice>{todo.error}</Notice>}
    </Page>
  );
}
