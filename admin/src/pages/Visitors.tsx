// Visitor numbers for the public website. The website sends one anonymous count per page opened: no cookies, no IP addresses,
// nothing that identifies a person. So these are page views and arrivals, not "unique people".
import { useCallback, useEffect, useState } from 'react';
import { rpc } from '../api';
import { BarList, ChartCard, LineChart } from '../charts';
import { Notice, Stat, num, useLoad } from '../ui';

type KN = { k: string; n: number };
type Data = { days: number; views: number; entries: number; today: number; by_day: { day: string; views: number; entries: number }[]; by_path: KN[]; by_ref: KN[]; by_locale: KN[]; by_device: KN[] };
const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days']] as const;
const LANG: Record<string, string> = { en: 'English', fr: 'French', es: 'Spanish', de: 'German', it: 'Italian', pt: 'Portuguese', ja: 'Japanese', ar: 'Arabic' };
const DEVICE: Record<string, string> = { phone: 'Phone', tablet: 'Tablet', desktop: 'Computer' };
const shortDay = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function Visitors() {
  const [days, setDays] = useState<number>(30);
  const { data, error, loading, reload, setData } = useLoad(() => rpc<Data>('admin_site_visits', { p_days: days }), [days]);
  // quiet refresh every 60 seconds while this tab is on screen
  const quiet = useCallback(() => { if (document.hidden) return; rpc<Data>('admin_site_visits', { p_days: days }).then(setData).catch(() => {}); }, [days, setData]);
  useEffect(() => { const t = window.setInterval(quiet, 60000); return () => window.clearInterval(t); }, [quiet]);
  const rows = (list: KN[], name: (k: string) => string = (k) => k) => list.map((x) => ({ label: name(x.k), n: x.n }));
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="tabs" role="group" aria-label="Period">{RANGES.map(([d, l]) => <button key={d} className={'btn small' + (days === d ? ' primary' : '')} aria-pressed={days === d} onClick={() => setDays(d)}>{l}</button>)}</div>
        <button className="btn small" disabled={loading} onClick={() => void reload()}>Refresh</button>
      </div>
      {data && (
        <>
          <div className="tiles">
            <Stat label={`Page views, last ${data.days} days`} value={num(data.views)} />
            <Stat label="Arrivals from outside the site" value={num(data.entries)} note="A rough count of visits" />
            <Stat label="Page views today" value={num(data.today)} note="Days are counted in UTC" />
          </div>
          <ChartCard title="Per day" about="Page views, and arrivals from outside the site." legend={[{ label: 'Page views', slot: 1 }, { label: 'Arrivals', slot: 2 }]}>
            <LineChart labels={data.by_day.map((d) => shortDay(d.day))} series={[{ key: 'v', label: 'Page views', values: data.by_day.map((d) => d.views) }, { key: 'e', label: 'Arrivals', values: data.by_day.map((d) => d.entries) }]} />
          </ChartCard>
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <ChartCard title="Pages" about="Page views by address."><BarList rows={rows(data.by_path)} empty="No page views yet." /></ChartCard>
            <ChartCard title="Where visitors came from" about="The website they arrived from. “Typed or unknown” covers typed addresses, apps and browsers that hide it."><BarList rows={rows(data.by_ref, (k) => k || 'Typed or unknown')} slot={2} empty="No arrivals yet." /></ChartCard>
            <ChartCard title="Site language"><BarList rows={rows(data.by_locale, (k) => LANG[k] ?? k)} slot={3} empty="No page views yet." /></ChartCard>
            <ChartCard title="Screen"><BarList rows={rows(data.by_device, (k) => DEVICE[k] ?? k)} empty="No page views yet." /></ChartCard>
          </div>
        </>)}
      <p className="muted small">How this is counted: the website adds one to a total each time a page is opened. It uses no cookies and stores no IP address or visitor id, so the same person on two days counts twice and “unique visitors” cannot be shown. Browsers that ask not to be tracked, and automated browsers, are not counted. The numbers are a guide, not an audit: a determined person could inflate them, so a daily ceiling applies.</p>
    </>
  );
}
