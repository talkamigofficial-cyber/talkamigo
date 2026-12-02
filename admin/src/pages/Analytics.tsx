// Growth numbers. Counts only (no names). Team accounts are left out.
import { rpc } from '../api';
import { Notice, Page, num, useLoad } from '../ui';

type Count = { code?: string; plan?: string; method?: string; n: number };
type Data = { funnel: Record<string, number>; per_day: { day: string; accounts: number; finished: number }[]; countries: Count[]; plans: Count[]; learning: Count[]; speaks: Count[]; sign_in: Count[];
  teachers: number; suspended: number; reports_open: number };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : '—');
const STEPS: [string, string][] = [['accounts', 'Started (entered an email or Google)'], ['confirmed', 'Confirmed their email'], ['profile_started', 'Started their profile'], ['finished', 'Finished sign-up'], ['with_photo', 'Added a photo']];

function Counts({ title, rows, label }: { title: string; rows: Count[]; label: (c: Count) => string }) {
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <div className="card"><h2>{title}</h2>
      {rows.length === 0 ? <p className="muted">No data yet.</p> : <table className="plain"><tbody>{rows.map((r) => <tr key={label(r)}><td>{label(r)}</td><td className="right"><b>{num(r.n)}</b></td><td className="right muted">{pct(r.n, total)}</td></tr>)}</tbody></table>}
    </div>);
}

export function Analytics() {
  const { data, error, loading } = useLoad(() => rpc<Data>('admin_analytics'), []);
  if (error) return <Page title="Analytics"><Notice>{error}</Notice></Page>;
  if (loading || !data) return <Page title="Analytics"><p className="muted">Loading…</p></Page>;
  const f = data.funnel;
  let names: Intl.DisplayNames | null = null, langs: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames(undefined, { type: 'region' }); langs = new Intl.DisplayNames(undefined, { type: 'language' }); } catch { /* older browser: show codes */ }
  const safe = (d: Intl.DisplayNames | null, c?: string) => { try { return (c && d?.of(c)) || c || '—'; } catch { return c ?? '—'; } };
  return (
    <Page title="Analytics" about="Who is signing up and where they stop. Live from the backend; team accounts are not counted.">
      <div className="tiles">
        <div className="tile"><span className="num">{num(f.finished)}</span><span className="muted">Members (finished sign-up)</span></div>
        <div className="tile"><span className="num">{num(f.active_7d)}</span><span className="muted">Signed in, last 7 days</span></div>
        <div className="tile"><span className="num">{num(f.active_30d)}</span><span className="muted">Signed in, last 30 days</span></div>
        <div className="tile"><span className="num">{num(data.teachers)}</span><span className="muted">Teachers</span></div>
        <div className="tile"><span className="num">{num(data.suspended)}</span><span className="muted">Suspended</span></div>
        <div className="tile"><span className="num">{num(data.reports_open)}</span><span className="muted">Reports waiting</span></div>
      </div>
      <h2>Sign-up, step by step</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Step</th><th>People</th><th>Of everyone who started</th><th>Of the step before</th></tr></thead>
        <tbody>{STEPS.map(([k, l], i) => <tr key={k}><td>{l}</td><td><b>{num(f[k])}</b></td><td>{pct(f[k], f.accounts)}</td><td>{i === 0 ? '—' : pct(f[k], f[STEPS[i - 1][0]])}</td></tr>)}</tbody></table></div>
      <h2>Last 14 days</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Day</th><th>New accounts</th><th>Of those, finished sign-up</th></tr></thead>
        <tbody>{data.per_day.map((d) => <tr key={d.day}><td>{new Date(d.day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</td><td>{d.accounts || <span className="muted">0</span>}</td><td>{d.finished || <span className="muted">0</span>}</td></tr>)}</tbody></table></div>
      <div className="cols">
        <Counts title="Countries" rows={data.countries} label={(c) => safe(names, c.code)} />
        <Counts title="Learning" rows={data.learning} label={(c) => safe(langs, c.code)} />
        <Counts title="Speaks natively" rows={data.speaks} label={(c) => safe(langs, c.code)} />
        <Counts title="Plans" rows={data.plans} label={(c) => c.plan ?? '—'} />
        <Counts title="Signs in with" rows={data.sign_in} label={(c) => c.method ?? '—'} />
      </div>
      <p className="muted small">Not measured yet: what people do inside the app (rooms, Flicks, chats, gifts), store revenue and website visitors. Those need the real app features and an analytics service (PostHog is the plan).</p>
    </Page>
  );
}
