// Charts for the admin site. Plain SVG, no library. They only draw what the backend returned: no sample numbers.
// Colours: chart series use their own blue / aqua / violet (brand red stays for actions). Every chart has a table nearby.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { num } from './ui';

function useWidth() {
  const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
const nice = (max: number) => { if (max <= 4) return 4; const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 5 ? 5 : m <= 8 ? 8 : 10) * p; };

export type Series = { key: string; label: string; values: number[] };
export function ChartCard({ title, about, legend, children, actions }: { title: string; about?: string; legend?: { label: string; slot: number }[]; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="card chart">
      <div className="charthead"><div><h2>{title}</h2>{about && <p className="muted small">{about}</p>}</div>
        <div className="row">{legend && legend.length > 1 && <ul className="legend">{legend.map((l) => <li key={l.label}><i className={'dot s' + l.slot} />{l.label}</li>)}</ul>}{actions}</div></div>
      {children}
    </div>
  );
}

// Change over time: up to 3 lines on one axis, with a crosshair and a tooltip.
export function LineChart({ labels, series, height = 220, area = true }: { labels: string[]; series: Series[]; height?: number; area?: boolean }) {
  const [ref, w] = useWidth(); const [at, setAt] = useState<number | null>(null);
  const n = labels.length, L = 36, R = 12, T = 12, B = 26, iw = Math.max(10, w - L - R), ih = height - T - B;
  const top = nice(Math.max(1, ...series.flatMap((s) => s.values)));
  const x = (i: number) => L + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw), y = (v: number) => T + ih - (v / top) * ih;
  const path = (v: number[]) => v.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p).toFixed(1)).join(' ');
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
  const empty = series.every((s) => s.values.every((v) => !v));
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - L) / iw) * (n - 1));
    setAt(Math.max(0, Math.min(n - 1, i)));
  }
  return (
    <div className="plot" ref={ref} style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={series.map((s) => s.label).join(' and ') + ' over time'} onPointerMove={move} onPointerLeave={() => setAt(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line className="grid" x1={L} x2={w - R} y1={y(top * f)} y2={y(top * f)} /><text className="axis" x={L - 8} y={y(top * f) + 4} textAnchor="end">{num(Math.round(top * f))}</text></g>)}
          {labels.map((l, i) => (i % every === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= every * 0.6) ? <text key={i} className="axis" x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{l}</text> : null)}
          {series.map((s, k) => <g key={s.key} className={'s' + (k + 1)}>
            {area && k === 0 && n > 1 && <path className="area" d={path(s.values) + ` L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} />}
            <path className="line" d={path(s.values)} />
            {n === 1 && <circle className="pt" cx={x(0)} cy={y(s.values[0])} r={4} />}
          </g>)}
          {at !== null && <g><line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={T + ih} />{series.map((s, k) => <circle key={s.key} className={'pt s' + (k + 1)} cx={x(at)} cy={y(s.values[at])} r={4.5} />)}</g>}
        </svg>
      )}
      {empty && <p className="plotempty muted">Nothing in this period yet.</p>}
      {at !== null && w > 0 && (
        <div className="tip" style={{ left: Math.min(Math.max(x(at), 70), w - 70), top: T }}>
          <b>{labels[at]}</b>{series.map((s, k) => <span key={s.key}><i className={'dot s' + (k + 1)} />{s.label} <b>{num(s.values[at])}</b></span>)}
        </div>
      )}
    </div>
  );
}

// Magnitude by category: horizontal bars, one colour, biggest first, value and share at the end.
export function BarList({ rows, slot = 1, empty = 'No data yet.' }: { rows: { label: string; n: number; note?: string }[]; slot?: number; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n)), total = rows.reduce((a, r) => a + r.n, 0);
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="barlist">{rows.map((r) => (
      <li key={r.label} title={`${r.label}: ${num(r.n)}`}>
        <span className="bl-l">{r.label}</span>
        <span className="bl-t"><i className={'s' + slot} style={{ width: Math.max(r.n ? 2 : 0, (r.n / max) * 100) + '%' }} /></span>
        <b>{num(r.n)}</b><span className="muted small bl-p">{r.note ?? (total ? Math.round((r.n / total) * 100) + '%' : '—')}</span>
      </li>))}
    </ul>
  );
}

// Parts of a whole (2 to 5 parts): a ring with the total in the middle and a legend that carries the numbers.
export function Donut({ parts, totalLabel }: { parts: { label: string; n: number }[]; totalLabel: string }) {
  const total = parts.reduce((a, p) => a + p.n, 0), r = 54, c = 2 * Math.PI * r; let off = 0;
  return (
    <div className="donut">
      <svg width="148" height="148" viewBox="0 0 148 148" role="img" aria-label={parts.map((p) => `${p.label} ${p.n}`).join(', ')}>
        <circle className="ring0" cx="74" cy="74" r={r} />
        {total > 0 && parts.map((p, i) => { const len = (p.n / total) * c, gap = parts.filter((q) => q.n).length > 1 ? 3 : 0; const el = <circle key={p.label} className={'ring s' + (i + 1)} cx="74" cy="74" r={r} strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 74 74)"><title>{`${p.label}: ${num(p.n)}`}</title></circle>; off += len; return el; })}
        <text className="dn" x="74" y="72" textAnchor="middle">{num(total)}</text><text className="axis" x="74" y="90" textAnchor="middle">{totalLabel}</text>
      </svg>
      <ul className="legend col">{parts.map((p, i) => <li key={p.label}><i className={'dot s' + (i + 1)} /><span>{p.label}</span><b>{num(p.n)}</b><span className="muted small">{total ? Math.round((p.n / total) * 100) + '%' : '—'}</span></li>)}</ul>
    </div>
  );
}
