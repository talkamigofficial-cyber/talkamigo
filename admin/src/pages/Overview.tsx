import { can, rpc, type Me } from '../api';
import { planName } from '../words';
import { Notice, Page, num, useLoad } from '../ui';
import { Icon } from '../icons';
import { ChartCard, Donut, LineChart } from '../charts';

type Trend = { per_day: { day: string; accounts: number; finished: number }[]; plans: { plan?: string; n: number }[] };
const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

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
  // sign-up trend and plan split: real numbers, only for roles that may see analytics
  const trend = useLoad(async () => (can(me, 'analytics.read') ? rpc<Trend>('admin_analytics') : null), []);
  const tiles: [string, number | null | undefined, string, string][] = [
    ['Accounts', data?.accounts, 'Everyone who has confirmed an email or Google sign-in', 'users'],
    ['Finished sign-up', data?.finished_signups, 'Accounts with a complete profile', 'check'],
    ['New in 7 days', data?.new_7d, 'Accounts created in the last 7 days', 'plus'],
    ['Teachers', data?.teachers, 'Approved teacher accounts', 'cap'],
    ['Plus / Infinity', data?.plus_infinity, 'Accounts on a paid plan', 'star'],
    ['Team members', data?.team, 'People with access to this site', 'shield'],
  ];
  if (can(me, 'money.read')) tiles.push(['Cash-outs waiting', data?.cashouts_waiting, 'Requested, in review or being sent', 'wallet']);
  const QUICK: [string, string, string, string | null][] = [['#/users', 'Find a member', 'users', 'users.read'], ['#/emails', 'Emails', 'mail', 'users.read'], ['#/money', 'Cash-outs and money', 'wallet', 'money.read'],
    ['#/catalogue', 'Prices, gifts and plans', 'gift', 'config.read'], ['#/settings', 'App settings', 'sliders', 'config.read'], ['#/reports', 'Reports', 'flag', 'moderation.read']];
  const days = trend.data ? [...trend.data.per_day].reverse() : [];
  const TODO_ICON: Record<string, string> = { '#/reports': 'flag', '#/money': 'wallet', '#/website': 'globe' };
  return (
    <Page title="Overview" about="How TalkAmigo is doing right now, and what is waiting for you.">
      {error && <Notice>{error}</Notice>}
      {data?.test_payments_on && <Notice kind="info">Test payments are switched on: lesson sales and payouts use fake money.</Notice>}
      <div className="quick" aria-label="Shortcuts">
        {QUICK.filter(([, , , perm]) => !perm || can(me, perm)).map(([href, label, icon]) => <a className="quickbtn" href={href} key={href}><span className="tic red"><Icon name={icon} /></span>{label}</a>)}
      </div>
      <div className="tiles" aria-busy={loading}>
        {tiles.map(([label, n, about, icon]) => (
          <div className="tile" key={label} title={about}><span className="tic"><Icon name={icon} /></span><span className="num">{loading ? '…' : n ?? '—'}</span><span className="muted">{label}</span></div>
        ))}
      </div>
      {trend.data && (
        <div className="grid2">
          <ChartCard title="New accounts" about="Per day, last 14 days. Team accounts are not counted." legend={[{ label: 'New accounts', slot: 1 }, { label: 'Finished sign-up', slot: 2 }]}>
            <LineChart labels={days.map((d) => day(d.day))} series={[{ key: 'a', label: 'New accounts', values: days.map((d) => d.accounts) }, { key: 'f', label: 'Finished sign-up', values: days.map((d) => d.finished) }]} />
          </ChartCard>
          <ChartCard title="Members by plan" about="Everyone who finished sign-up.">
            {trend.data.plans.length ? <Donut totalLabel="members" parts={trend.data.plans.map((p) => ({ label: planName(p.plan), n: p.n }))} /> : <p className="muted">No members yet.</p>}
          </ChartCard>
        </div>
      )}
      {todo.data && todo.data.length > 0 && (
        <>
          <h2>Waiting for the team</h2>
          <div className="tiles">
            {todo.data.map(([label, n, href]) => <a className="tile link" key={label} href={href}><span className={'tic' + (n > 0 ? ' hot' : '')}><Icon name={TODO_ICON[href] ?? 'clock'} /></span><span className="num">{num(n)}</span><span className="muted">{label}</span></a>)}
          </div>
        </>
      )}
      {todo.error && <Notice>{todo.error}</Notice>}
    </Page>
  );
}
