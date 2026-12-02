import { can, rpc, type Me } from '../api';
import { Notice, Page, useLoad } from '../ui';

type Numbers = { accounts: number; finished_signups: number; new_7d: number; teachers: number; plus_infinity: number; cashouts_waiting: number | null; team: number; test_payments_on: boolean };

export function Overview({ me }: { me: Me }) {
  const { data, error, loading } = useLoad(() => rpc<Numbers>('admin_overview'), []);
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
    </Page>
  );
}
