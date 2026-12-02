// Money: what people hold (Coins, Diamonds), what we owe (cash-outs, teacher earnings), what came in (lesson sales).
// Every figure is calculated from the ledger on the server. Approving sends real money through Stripe.
import { useState } from 'react';
import { can, explain, payouts, rpc, type Me } from '../api';
import { Confirm, Notice, Page, money, num, useLoad, when } from '../ui';

type Group = { status: string; currency: string; n: number; amount_minor: number; diamonds?: number };
type Lessons = { currency: string; today_n: number; today_sales: number; today_ours: number; week_n: number; week_sales: number; week_ours: number;
  all_n: number; all_sales: number; all_teachers: number; all_ours: number; refunded_n: number; test_n: number };
type Overview = { coins_outstanding: number; diamonds_outstanding: number; diamonds_on_hold: number; cash_outs: Group[]; lessons: Lessons[];
  teacher_money: { currency: string; owed: number; ready: number; on_hold: number }[]; teacher_payouts: Group[];
  payout_accounts: { total: number; ready: number }; test_payments_on: boolean };
type CashOut = { id: string; user_id: string; diamonds: number; amount_minor: number; currency: string; status: string; failure: string | null; stripe_transfer_id: string | null;
  created_at: string; updated_at: string; display_name: string | null; username: string | null; country_code: string | null; mine: boolean; payout_ready: boolean;
  diamonds_balance: number; earlier_paid: number };
type Teacher = { id: string; display_name: string | null; username: string | null; currency: string; owed: number; ready: number; lessons_sold: number; sent: number;
  last_sent_at: string | null; problems: number; has_payout_account: boolean; payout_ready: boolean; payout_interval: string | null; is_teacher: boolean };
type TPayout = { id: string; amount_minor: number; currency: string; status: string; failure: string | null; created_at: string; display_name: string | null; username: string | null };
type Sale = { id: string; created_at: string; store: string; status: string; price_minor: number; teacher_minor: number; platform_minor: number; currency: string;
  teacher_name: string | null; student_name: string | null; lesson_ref: string | null };
type Balance = { available: { amount: number; currency: string }[]; pending: { amount: number; currency: string }[]; livemode: boolean };

const STATUS: Record<string, [string, string]> = {
  requested: ['Requested', 'grey'], review: ['Waiting for a decision', ''], sending: ['Being sent', 'dark'], sent: ['Sent to Stripe', 'ok'], paid: ['Paid to the bank', 'ok'],
  failed: ['Failed', ''], payout_failed: ['Bank refused', ''], cancelled: ['Cancelled', 'grey'], refunded: ['Refunded', 'grey'],
};
export const StatusPill = ({ s }: { s: string }) => <span className={'pill ' + (STATUS[s]?.[1] ?? 'grey')}>{STATUS[s]?.[0] ?? s}</span>;
const who = (n: string | null, u: string | null) => <><b>{n ?? '—'}</b>{u && <span className="muted"> @{u}</span>}</>;
const TABS = [['overview', 'Overview'], ['cashouts', 'Cash-outs'], ['teachers', 'Teachers'], ['sales', 'Lesson sales']] as const;

export function Money({ me }: { me: Me }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview');
  return (
    <Page title="Money" about="Coins, Diamonds, cash-outs, teacher earnings and lesson sales. Figures come from the ledger, never typed by hand.">
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'overview' && <MoneyOverview />}
      {tab === 'cashouts' && <CashOuts me={me} />}
      {tab === 'teachers' && <Teachers />}
      {tab === 'sales' && <Sales />}
    </Page>
  );
}

function MoneyOverview() {
  const { data, error, loading } = useLoad(() => rpc<Overview>('admin_money_overview'), []);
  const bal = useLoad(() => payouts<Balance>('balance'), []);
  if (error) return <Notice>{error}</Notice>;
  if (loading || !data) return <p className="muted">Loading…</p>;
  const waiting = data.cash_outs.filter((g) => ['requested', 'review', 'sending'].includes(g.status));
  return (
    <>
      {data.test_payments_on && <Notice kind="info">Test payments are switched on: lesson sales and payouts on this backend use fake money.</Notice>}
      <h2>Held by members</h2>
      <div className="tiles">
        <div className="tile"><span className="num">{num(data.coins_outstanding)}</span><span className="muted">Coins held (no cash value)</span></div>
        <div className="tile"><span className="num">{num(data.diamonds_outstanding)}</span><span className="muted">Diamonds held</span></div>
        <div className="tile"><span className="num">{num(data.diamonds_on_hold)}</span><span className="muted">of which still on hold</span></div>
        <div className="tile"><span className="num">{data.payout_accounts.ready} / {data.payout_accounts.total}</span><span className="muted">Payout accounts ready</span></div>
      </div>
      <h2>TalkAmigo's Stripe balance</h2>
      {bal.error ? <Notice kind="info">Could not read the Stripe balance: {bal.error}</Notice> : bal.loading || !bal.data ? <p className="muted">Loading…</p> : (
        <div className="tiles">
          {bal.data.available.map((b) => <div className="tile" key={'a' + b.currency}><span className="num">{money(b.amount, b.currency)}</span><span className="muted">Available to pay out{bal.data!.livemode ? '' : ' (test money)'}</span></div>)}
          {bal.data.pending.filter((b) => b.amount !== 0).map((b) => <div className="tile" key={'p' + b.currency}><span className="num">{money(b.amount, b.currency)}</span><span className="muted">Arriving soon</span></div>)}
        </div>
      )}
      <h2>What we owe</h2>
      <div className="tiles">
        {waiting.length === 0 && <div className="tile"><span className="num">0</span><span className="muted">Cash-outs waiting</span></div>}
        {waiting.map((g) => <div className="tile" key={g.status + g.currency}><span className="num">{money(g.amount_minor, g.currency)}</span><span className="muted">{g.n} cash-out{g.n === 1 ? '' : 's'} · {STATUS[g.status]?.[0] ?? g.status}</span></div>)}
        {data.teacher_money.map((t) => <div className="tile" key={t.currency}><span className="num">{money(t.owed, t.currency)}</span><span className="muted">Owed to teachers · {money(t.ready, t.currency)} ready, {money(t.on_hold, t.currency)} on hold</span></div>)}
      </div>
      <h2>Lesson sales</h2>
      {data.lessons.length === 0 ? <p className="muted">No lesson has been sold yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>Currency</th><th>Today</th><th>Last 7 days</th><th>All time</th><th>Teachers' share</th><th>TalkAmigo's share</th><th>Refunded</th></tr></thead>
          <tbody>{data.lessons.map((l) => (
            <tr key={l.currency}><td>{l.currency.toUpperCase()}</td><td>{money(l.today_sales, l.currency)} <span className="muted">({l.today_n})</span></td>
              <td>{money(l.week_sales, l.currency)} <span className="muted">({l.week_n})</span></td><td>{money(l.all_sales, l.currency)} <span className="muted">({l.all_n})</span></td>
              <td>{money(l.all_teachers, l.currency)}</td><td>{money(l.all_ours, l.currency)}</td><td>{l.refunded_n}</td></tr>))}
          </tbody></table></div>
      )}
      {data.lessons.some((l) => l.test_n > 0) && <p className="muted small">These totals include {data.lessons.reduce((a, l) => a + l.test_n, 0)} test purchases made with fake money. Sales figures are before store fees and VAT.</p>}
      <h2>Money already sent</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Type</th><th>Status</th><th>Number</th><th>Amount</th></tr></thead>
        <tbody>
          {data.cash_outs.filter((g) => !waiting.includes(g)).map((g) => <tr key={'c' + g.status + g.currency}><td>Diamond cash-outs</td><td><StatusPill s={g.status} /></td><td>{g.n}</td><td>{money(g.amount_minor, g.currency)}</td></tr>)}
          {data.teacher_payouts.map((g) => <tr key={'t' + g.status + g.currency}><td>Teacher payouts</td><td><StatusPill s={g.status} /></td><td>{g.n}</td><td>{money(g.amount_minor, g.currency)}</td></tr>)}
          {data.cash_outs.length + data.teacher_payouts.length === 0 && <tr><td colSpan={4} className="empty">Nothing has been paid out yet.</td></tr>}
        </tbody></table></div>
    </>
  );
}

function CashOuts({ me }: { me: Me }) {
  const [openOnly, setOpenOnly] = useState(true);
  const { data, error, loading, reload } = useLoad(() => rpc<CashOut[]>('admin_cashouts', { p_open_only: openOnly }), [openOnly]);
  const [ask, setAsk] = useState<{ kind: 'approve' | 'decline'; co: CashOut } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const mayAct = can(me, 'money.approve');

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true); setNote(null);
    try { await fn(); setNote({ kind: 'ok', text: done }); } catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(false); setAsk(null); setReason(''); void reload();
  }
  return (
    <>
      <div className="row between">
        <label className="check"><input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Only show cash-outs that need attention</label>
        <button className="btn small" onClick={() => void reload()} disabled={loading}>Refresh</button>
      </div>
      {error && <Notice>{error}</Notice>}
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {!mayAct && <Notice kind="info">Your role can see cash-outs but not approve or decline them.</Notice>}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>Person</th><th>Amount</th><th>Diamonds</th><th>Status</th><th>Checks</th><th>Requested</th><th>Decision</th></tr></thead>
        <tbody>
          {data?.map((c) => (
            <tr key={c.id}>
              <td><a href={'#/users/' + c.user_id}>{who(c.display_name, c.username)}</a> <span className="muted">{c.country_code}</span></td>
              <td><b>{money(c.amount_minor, c.currency)}</b></td>
              <td>{num(c.diamonds)}</td>
              <td><StatusPill s={c.status} />{c.failure && <div className="muted small">{c.failure}</div>}</td>
              <td className="small">
                <div>{c.payout_ready ? '✓ Payout account ready' : '⚠ Payout account not ready'}</div>
                <div>{c.diamonds_balance >= 0 ? '✓' : '⚠'} Balance now: {num(c.diamonds_balance)} Diamonds</div>
                <div className="muted">{c.earlier_paid === 0 ? 'First cash-out' : c.earlier_paid + ' paid before'}</div>
              </td>
              <td>{when(c.created_at)}</td>
              <td>
                {c.mine ? <span className="muted small">Your own: another team member must decide.</span> : !mayAct ? '—' : c.status === 'review' || c.status === 'requested' ? (
                  <div className="row">
                    {c.status === 'review' && <button className="btn small primary" disabled={busy || !c.payout_ready} onClick={() => setAsk({ kind: 'approve', co: c })}>Approve</button>}
                    <button className="btn small" disabled={busy} onClick={() => setAsk({ kind: 'decline', co: c })}>Decline</button>
                  </div>
                ) : c.status === 'sending' ? (
                  <button className="btn small" disabled={busy} onClick={() => run(() => payouts('retry', { id: c.id }), 'Checked with Stripe. The list shows the result.')}>Check with Stripe</button>
                ) : '—'}
              </td>
            </tr>
          ))}
          {!loading && data?.length === 0 && <tr><td colSpan={7} className="empty">{openOnly ? 'No cash-out is waiting.' : 'Nobody has asked for a cash-out yet.'}</td></tr>}
        </tbody></table></div>
      {ask?.kind === 'approve' && (
        <Confirm title="Send this money?" confirmLabel={'Send ' + money(ask.co.amount_minor, ask.co.currency)} busy={busy} onCancel={() => setAsk(null)}
          onConfirm={() => run(() => payouts('approve', { id: ask.co.id }), 'Approved. The money is on its way through Stripe.')}>
          <p><b>{money(ask.co.amount_minor, ask.co.currency)}</b> will be sent from TalkAmigo's Stripe balance to <b>{ask.co.display_name ?? 'this person'}</b> for {num(ask.co.diamonds)} Diamonds.</p>
          <p className="muted">This cannot be undone here. Your name is recorded in the audit log.</p>
        </Confirm>
      )}
      {ask?.kind === 'decline' && (
        <Confirm title="Decline this cash-out?" confirmLabel="Decline and return Diamonds" danger busy={busy} onCancel={() => { setAsk(null); setReason(''); }}
          onConfirm={() => run(() => rpc('admin_cashout_decline', { p_id: ask.co.id, p_reason: reason }), 'Declined. The Diamonds are back in their wallet.')}>
          <p>No money is sent. The {num(ask.co.diamonds)} Diamonds go back to {ask.co.display_name ?? 'this person'}.</p>
          <label htmlFor="why">Reason (kept in the audit log)</label>
          <input id="why" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={150} autoFocus placeholder="e.g. Name does not match the bank account" />
        </Confirm>
      )}
    </>
  );
}

function Teachers() {
  const t = useLoad(() => rpc<Teacher[]>('admin_teacher_money'), []);
  const p = useLoad(() => rpc<TPayout[]>('admin_teacher_payouts', { p_limit: 50 }), []);
  return (
    <>
      {t.error && <Notice>{t.error}</Notice>}
      <p className="muted">Teachers are paid automatically by Stripe on their own schedule once the money is past its hold. Nothing here needs a manual click.</p>
      <div className="tablewrap" aria-busy={t.loading}><table>
        <thead><tr><th>Teacher</th><th>Owed now</th><th>Ready to pay</th><th>Lessons sold</th><th>Already sent</th><th>Last payout</th><th>Payout account</th></tr></thead>
        <tbody>
          {t.data?.map((x) => (
            <tr key={x.id}>
              <td><a href={'#/users/' + x.id}>{who(x.display_name, x.username)}</a>{!x.is_teacher && <span className="pill grey">No longer a teacher</span>}</td>
              <td><b>{money(x.owed, x.currency)}</b></td><td>{money(x.ready, x.currency)}</td><td>{x.lessons_sold}</td><td>{money(x.sent, x.currency)}</td><td>{when(x.last_sent_at)}</td>
              <td>{x.payout_ready ? <span className="pill ok">Ready · {x.payout_interval ?? 'daily'}</span> : x.has_payout_account ? <span className="pill">Set-up not finished</span> : <span className="pill grey">Not set up</span>}
                {x.problems > 0 && <span className="pill">{x.problems} problem{x.problems === 1 ? '' : 's'}</span>}</td>
            </tr>
          ))}
          {!t.loading && t.data?.length === 0 && <tr><td colSpan={7} className="empty">No teachers yet.</td></tr>}
        </tbody></table></div>
      <h2>Latest teacher payouts</h2>
      {p.error && <Notice>{p.error}</Notice>}
      <div className="tablewrap" aria-busy={p.loading}><table>
        <thead><tr><th>Teacher</th><th>Amount</th><th>Status</th><th>When</th></tr></thead>
        <tbody>
          {p.data?.map((x) => <tr key={x.id}><td>{who(x.display_name, x.username)}</td><td>{money(x.amount_minor, x.currency)}</td><td><StatusPill s={x.status} />{x.failure && <div className="muted small">{x.failure}</div>}</td><td>{when(x.created_at)}</td></tr>)}
          {!p.loading && p.data?.length === 0 && <tr><td colSpan={4} className="empty">No teacher payout yet.</td></tr>}
        </tbody></table></div>
    </>
  );
}

function Sales() {
  const { data, error, loading } = useLoad(() => rpc<Sale[]>('admin_lesson_sales', { p_limit: 100 }), []);
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>When</th><th>Teacher</th><th>Student</th><th>Price</th><th>Teacher gets</th><th>TalkAmigo keeps</th><th>Paid with</th><th>Status</th></tr></thead>
        <tbody>
          {data?.map((s) => <tr key={s.id}><td>{when(s.created_at)}</td><td>{s.teacher_name ?? '—'}</td><td>{s.student_name ?? '—'}</td><td>{money(s.price_minor, s.currency)}</td>
            <td>{money(s.teacher_minor, s.currency)}</td><td>{money(s.platform_minor, s.currency)}</td>
            <td>{s.store === 'test' ? <span className="pill grey">Test money</span> : s.store}</td><td><StatusPill s={s.status} /></td></tr>)}
          {!loading && data?.length === 0 && <tr><td colSpan={8} className="empty">No lesson has been sold yet.</td></tr>}
        </tbody></table></div>
      <p className="muted small">The latest 100 sales.</p>
    </>
  );
}
