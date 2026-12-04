// Plans, gifts and coin packs: one shared list that the app, the public website and this site all read.
import { PERIODS, cap } from '../words';
import { useState } from 'react';
import { can, explain, rpc, supabase, type Me } from '../api';
import { Notice, Page, money, num, useLoad } from '../ui';

type Plan = { key: string; name: string; tagline: string; benefits: string[]; products: { id: string; period: string; ref_price_minor: number; currency: string }[]; sort: number };
type Gift = { key: string; name: string; emoji: string; coins: number; category: string; starts_at: string | null; ends_at: string | null; active: boolean; sort: number };
type Pack = { product_id: string; coins: number; ref_price_minor: number; currency: string; active: boolean; sort: number };
const CATS = ['popular', 'love', 'luxury', 'seasonal'];
const TABS = [['gifts', 'Gifts'], ['packs', 'Coin packs'], ['plans', 'Plans']] as const;

async function table<T>(name: string, order: string) {
  const { data, error } = await supabase.from(name).select('*').order(order);
  if (error) throw error;
  return data as T[];
}

export function Catalogue({ me }: { me: Me }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('gifts');
  const edit = can(me, 'config.write');
  return (
    <Page title="Plans, gifts & coins" about="What people can buy and send. One list for the app, the public website and this site. Real prices are set in the App Store and Google Play; the prices here are the reference shown on the website.">
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      <Notice kind="info">The app on people's phones is still the prototype, so it does not read this list yet. It will when gifts and purchases are built in the real app.</Notice>
      {!edit && <Notice kind="info">Your role can see this list but not change it.</Notice>}
      {tab === 'gifts' && <Gifts edit={edit} />}
      {tab === 'packs' && <Packs edit={edit} />}
      {tab === 'plans' && <Plans edit={edit} />}
    </Page>
  );
}

function useSave(reload: () => unknown) {
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(list: string, row: Record<string, unknown>) {
    setBusy(true); setNote(null);
    try { await rpc('admin_catalog_save', { p_list: list, p_row: row }); setNote({ kind: 'ok', text: 'Saved. It is recorded in the audit log.' }); await reload(); return true; }
    catch (e) { const m = explain(e); setNote({ kind: 'error', text: /gifts_coins_check/.test(m) ? 'A gift price must be a multiple of 4 coins, so the Diamonds are a whole number.' : /check|invalid input/.test(m) ? 'One of the values is not valid. Check the numbers and the id (small letters, numbers and _ only).' : m }); return false; }
    finally { setBusy(false); }
  }
  return { note, busy, save };
}

function Gifts({ edit }: { edit: boolean }) {
  const { data, error, reload } = useLoad(() => table<Gift>('gifts', 'sort'), []);
  const rate = useLoad(async () => { const { data } = await supabase.from('app_config').select('value').eq('key', 'diamond_rate_pct').single(); return Number(data?.value ?? 25); }, []);
  const { note, busy, save } = useSave(reload);
  const blank: Gift = { key: '', name: '', emoji: '', coins: 20, category: 'popular', starts_at: null, ends_at: null, active: true, sort: 100 };
  const [f, setF] = useState<Gift | null>(null);
  const isNew = !!f && !data?.some((g) => g.key === f.key);
  const pct = rate.data ?? 25;
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="tablewrap"><table>
        <thead><tr><th>Gift</th><th>Price</th><th>Receiver gets</th><th>Category</th><th>Shown</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {data?.map((g) => (
            <tr key={g.key}><td><span aria-hidden>{g.emoji}</span> <b>{g.name}</b></td><td>{num(g.coins)} coins</td><td>{num((g.coins * pct) / 100)} Diamonds</td><td>{cap(g.category)}</td>
              <td className="small">{g.starts_at || g.ends_at ? `${g.starts_at?.slice(0, 10) ?? '…'} → ${g.ends_at?.slice(0, 10) ?? '…'}` : 'Always'}</td>
              <td>{g.active ? <span className="pill ok">On</span> : <span className="pill grey">Off</span>}</td>
              <td>{edit && <button className="btn small" onClick={() => setF({ ...g })}>Edit</button>}</td></tr>))}
        </tbody></table></div>
      <p className="muted small">Receivers get {pct}% of a gift's coins as Diamonds (change it in App settings → “Diamonds the receiver gets”). Gifts are switched off, never deleted, so past gifts keep their name.</p>
      {edit && !f && <button className="btn" onClick={() => setF(blank)}>Add a gift</button>}
      {f && (
        <form className="card" onSubmit={async (e) => { e.preventDefault(); if (await save('gifts', { ...f, starts_at: f.starts_at || '', ends_at: f.ends_at || '' })) setF(null); }}>
          <h2>{isNew ? 'New gift' : 'Edit ' + f.name}</h2>
          <div className="formgrid">
            <label>Id (cannot change later)<input required pattern="[a-z0-9_]{2,30}" disabled={!isNew} value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} placeholder="e.g. snowman" /></label>
            <label>Name<input required maxLength={30} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label>Emoji<input maxLength={8} value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} /></label>
            <label>Price in coins (multiple of 4)<input type="number" required min={4} step={4} value={f.coins} onChange={(e) => setF({ ...f, coins: Number(e.target.value) })} /></label>
            <label>Category<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</select></label>
            <label>Order in the list<input type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} /></label>
            <label>Shown from (optional)<input type="date" value={f.starts_at?.slice(0, 10) ?? ''} onChange={(e) => setF({ ...f, starts_at: e.target.value || null })} /></label>
            <label>Shown until (optional)<input type="date" value={f.ends_at?.slice(0, 10) ?? ''} onChange={(e) => setF({ ...f, ends_at: e.target.value || null })} /></label>
            <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Switched on</label>
          </div>
          <div className="row end"><button type="button" className="btn" onClick={() => setF(null)}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save gift'}</button></div>
        </form>
      )}
    </>
  );
}

function Packs({ edit }: { edit: boolean }) {
  const { data, error, reload } = useLoad(() => table<Pack>('coin_packs', 'sort'), []);
  const { note, busy, save } = useSave(reload);
  const [f, setF] = useState<Pack | null>(null);
  const isNew = !!f && !data?.some((g) => g.product_id === f.product_id);
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="tablewrap"><table>
        <thead><tr><th>Pack</th><th>Coins</th><th>Reference price</th><th>Coins per {money(100, 'eur')}</th><th>Status</th><th></th></tr></thead>
        <tbody>{data?.map((p) => (
          <tr key={p.product_id}><td><b>{num(p.coins)} coins pack</b><div className="muted small">Store name: {p.product_id}</div></td><td>{num(p.coins)}</td><td>{money(p.ref_price_minor, p.currency)}</td><td>{((p.coins / p.ref_price_minor) * 100).toFixed(1)}</td>
            <td>{p.active ? <span className="pill ok">On</span> : <span className="pill grey">Off</span>}</td><td>{edit && <button className="btn small" onClick={() => setF({ ...p })}>Edit</button>}</td></tr>))}
        </tbody></table></div>
      <p className="muted small">A pack only works in the app once a product with the same id exists in App Store Connect and Google Play. That step is done in the stores, not here.</p>
      {edit && !f && <button className="btn" onClick={() => setF({ product_id: '', coins: 100, ref_price_minor: 199, currency: 'eur', active: true, sort: 100 })}>Add a coin pack</button>}
      {f && (
        <form className="card" onSubmit={async (e) => { e.preventDefault(); if (await save('coin_packs', f)) setF(null); }}>
          <h2>{isNew ? 'New coin pack' : 'Edit ' + f.product_id}</h2>
          <div className="formgrid">
            <label>Store product id<input required pattern="[a-z0-9_]{3,40}" disabled={!isNew} value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })} placeholder="coins_1300" /></label>
            <label>Coins<input type="number" required min={1} value={f.coins} onChange={(e) => setF({ ...f, coins: Number(e.target.value) })} /></label>
            <label>Reference price (cents)<input type="number" required min={1} value={f.ref_price_minor} onChange={(e) => setF({ ...f, ref_price_minor: Number(e.target.value) })} /></label>
            <label>Order in the list<input type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} /></label>
            <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Switched on</label>
          </div>
          <div className="row end"><button type="button" className="btn" onClick={() => setF(null)}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save pack'}</button></div>
        </form>
      )}
    </>
  );
}

function Plans({ edit }: { edit: boolean }) {
  const { data, error, reload } = useLoad(() => table<Plan>('plans', 'sort'), []);
  const { note, busy, save } = useSave(reload);
  const [f, setF] = useState<(Plan & { text: string }) | null>(null);
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="cols">
        {data?.map((p) => (
          <div className="card" key={p.key}>
            <h2>{p.name} <span className="muted small">{p.tagline}</span></h2>
            <ul>{p.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
            {p.products.map((x) => <div key={x.id} className="small"><b>{money(x.ref_price_minor, x.currency)}</b> {PERIODS[x.period] ?? x.period}</div>)}
            {edit && <button className="btn small" style={{ marginTop: 12 }} onClick={() => setF({ ...p, text: p.benefits.join('\n') })}>Edit texts and prices</button>}
          </div>))}
      </div>
      <p className="muted small">The three plans themselves are fixed, because the server's rules depend on them. What each plan really unlocks (room time, seats…) is in App settings. Here you change the name, the benefit lines and the reference prices.</p>
      {f && (
        <form className="card" onSubmit={async (e) => { e.preventDefault(); if (await save('plans', { key: f.key, name: f.name, tagline: f.tagline, benefits: f.text.split('\n').map((s) => s.trim()).filter(Boolean), products: f.products })) setF(null); }}>
          <h2>Edit {f.name}</h2>
          <div className="formgrid">
            <label>Name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label>Short line<input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></label>
            {f.products.map((x, i) => <label key={x.id}>{x.id}: reference price (cents)<input type="number" min={1} value={x.ref_price_minor}
              onChange={(e) => setF({ ...f, products: f.products.map((y, j) => (j === i ? { ...y, ref_price_minor: Number(e.target.value) } : y)) })} /></label>)}
          </div>
          <label>Benefits, one per line<textarea rows={8} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></label>
          <div className="row end"><button type="button" className="btn" onClick={() => setF(null)}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save plan'}</button></div>
        </form>
      )}
    </>
  );
}
