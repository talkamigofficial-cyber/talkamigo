import { createPortal } from 'react-dom';
// Small shared pieces used by every page.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { explain } from './api';

export function Logo() {
  return <span className="logo" translate="no">Talk<b>Amigo</b><i>Admin</i></span>;
}

export function Notice({ kind = 'error', children }: { kind?: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const mark = kind === 'error' ? '⚠' : kind === 'ok' ? '✓' : 'ℹ';
  return <p className={'notice ' + kind} role={kind === 'error' ? 'alert' : 'status'}><span aria-hidden>{mark}</span> {children}</p>;
}

export function Page({ title, about, actions, children }: { title: string; about?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="page">
      <header className="pagehead">
        <div><h1>{title}</h1>{about && <p className="muted">{about}</p>}</div>
        {actions && <div className="row">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

// Loads something from the server; gives back the data, a loading flag, an error text and a reload function.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => {
    setLoading(true); setError('');
    return load().then(setData).catch((e) => setError(explain(e))).finally(() => setLoading(false));
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export function when(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function Confirm({ title, children, confirmLabel, danger, busy, onConfirm, onCancel }: {
  title: string; children: ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onCancel]);
  return createPortal(
    <div className="veil" onClick={onCancel}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <div className="dialogbody">{children}</div>
        <div className="row end">
          <button className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className={'btn ' + (danger ? 'danger' : 'primary')} onClick={onConfirm} disabled={busy}>{busy ? 'Saving…' : confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Money is stored in the smallest unit (pence, cents). 1999 + 'gbp' -> £19.99
export function money(minor: number | null | undefined, currency: string | null | undefined) {
  const v = (minor ?? 0) / 100;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: (currency || 'eur').toUpperCase() }).format(v); }
  catch { return v.toFixed(2) + ' ' + (currency ?? ''); }
}
export const num = (n: number | null | undefined) => (n ?? 0).toLocaleString();

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return <div className="stat"><span className="muted">{label}</span><b>{value}</b>{note && <span className="muted small">{note}</span>}</div>;
}
