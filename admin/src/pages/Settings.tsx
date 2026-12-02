// App settings = the app_config table: the numbers and switches the app and server read (no app update needed).
import { useState } from 'react';
import { can, explain, rpc, supabase, type Me } from '../api';
import { Confirm, Notice, Page, useLoad, when } from '../ui';

type Row = { key: string; value: unknown; updated_at: string };

// Plain-English names. A key missing here still shows (with its raw name), so new settings never disappear.
const ABOUT: Record<string, [group: string, label: string, help: string]> = {
  admin_two_step_required: ['Team security', 'Two-step sign-in compulsory for the team', 'When on, nobody on the team gets in without an authenticator app. Only an owner can change this.'],
  admin_recheck_seconds: ['Team security', 'Fresh code needed for sensitive actions (seconds)', '600 = money, prices, settings and team changes ask for an authenticator code typed in the last 10 minutes. Only an owner can change this.'],
  min_age: ['Accounts', 'Minimum age', 'Years. Checked by the server at sign-up.'],
  username_change_days: ['Accounts', 'Days between username changes', ''],
  max_native_languages: ['Accounts', 'Native languages allowed', ''],
  max_learning_languages: ['Accounts', 'Learning languages allowed', 'By plan.'],
  reserved_usernames: ['Accounts', 'Reserved usernames', 'Nobody can take these.'],
  signup_reminders_on: ['Sign-up reminders', 'Send reminder emails', 'To people who started but did not finish sign-up.'],
  signup_reminder_hours: ['Sign-up reminders', 'Hours before each reminder', ''],
  diamond_hold_days: ['Diamond cash-outs', 'Days Diamonds are on hold', 'Before they can be cashed out.'],
  cashouts_per_month: ['Diamond cash-outs', 'Cash-outs allowed per month', ''],
  cashout_tiers: ['Diamond cash-outs', 'Cash-out amounts', 'Per currency, in cents/pence.'],
  cashout_countries: ['Diamond cash-outs', 'Countries that can cash out', ''],
  cashout_auto_approve_minor: ['Diamond cash-outs', 'Auto-approve below (cents)', '0 = the team reviews every cash-out.'],
  teacher_share_pct: ['Lesson earnings', "Teacher's share (%)", 'Of what is left after the store fee and VAT.'],
  store_fee_pct: ['Lesson earnings', 'Store fee (%)', ''],
  vat_pct_estimate: ['Lesson earnings', 'VAT estimate (%)', ''],
  lesson_price_minor: ['Lesson earnings', 'Lesson price (cents)', ''],
  teacher_earning_hold_days: ['Lesson earnings', 'Days earnings are on hold', ''],
  teacher_payout_min_minor: ['Lesson earnings', 'Smallest payout (cents)', ''],
  earnings_currency: ['Lesson earnings', 'Earnings currency', ''],
  diamond_rate_pct: ['Gifts and boosts', 'Diamonds per gift (%)', "Share of a gift's coins the receiver gets as Diamonds."],
  gift_daily_limit_coins: ['Gifts and boosts', 'Daily gift limit (coins)', 'Per sender.'],
  gift_confirm_from_coins: ['Gifts and boosts', 'Ask "are you sure" from (coins)', ''],
  gift_secure_from_coins: ['Gifts and boosts', 'Face ID / PIN from (coins)', ''],
  boost_prices: ['Gifts and boosts', 'Boost prices and lengths', 'Coins and minutes for each boost.'],
  room_daily_seconds_standard: ['Rooms', 'Room time per day, Standard (seconds)', '10800 = 3 hours. Plus and Infinity have no limit.'],
  stage_seats: ['Rooms', 'Seats on stage by plan', ''],
  test_payments_on: ['Lesson earnings', 'Test payments (fake money)', 'Must be off before real money.'],
};
const MONEY_GROUPS = ['Diamond cash-outs', 'Lesson earnings'];
const show = (v: unknown) => (typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v, null, 1).replace(/\n\s*/g, ' '));

export function Settings({ me }: { me: Me }) {
  const { data, error, reload } = useLoad(async () => {
    const { data, error } = await supabase.from('app_config').select('key,value,updated_at').order('key');
    if (error) throw error;
    return data as Row[];
  }, []);
  const [editing, setEditing] = useState<Row | null>(null);
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState<unknown>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState('');
  const mayEdit = can(me, 'config.write');

  const groups = new Map<string, Row[]>();
  for (const r of data ?? []) { const g = ABOUT[r.key]?.[0] ?? 'Other'; groups.set(g, [...(groups.get(g) ?? []), r]); }

  function start(r: Row) { setEditing(r); setText(JSON.stringify(r.value, null, 2)); setProblem(''); setSaved(''); }
  function review() {
    let v: unknown;
    try { v = JSON.parse(text); } catch { return setProblem('This is not valid. Text needs "quotes", lists need [ ], and true / false have no quotes.'); }
    if (v === null) return setProblem('A value is required.');
    if (typeof v !== typeof editing!.value || Array.isArray(v) !== Array.isArray(editing!.value)) return setProblem('The new value must be the same kind as the current one (number, text, yes/no, list…).');
    if (JSON.stringify(v) === JSON.stringify(editing!.value)) return setProblem('Nothing has changed.');
    setProblem(''); setConfirm(v);
  }
  async function save() {
    setBusy(true);
    try {
      await rpc('admin_config_set', { p_key: editing!.key, p_value: confirm });
      setSaved(`Saved “${ABOUT[editing!.key]?.[1] ?? editing!.key}”. The change is in the audit log.`);
      setEditing(null); setConfirm(undefined); await reload();
    } catch (e) { setProblem(explain(e)); setConfirm(undefined); }
    setBusy(false);
  }

  return (
    <Page title="App settings" about="Numbers and switches the app and the server read. A change applies straight away, with no app update, and is written to the audit log.">
      {error && <Notice>{error}</Notice>}
      {saved && <Notice kind="ok">{saved}</Notice>}
      {!mayEdit && <Notice kind="info">Your role can see these settings but not change them.</Notice>}
      {[...groups].map(([g, rows]) => (
        <div className="card" key={g}>
          <h2>{g}{MONEY_GROUPS.includes(g) && <span className="pill grey">Money</span>}</h2>
          {rows.map((r) => (
            <div className="setting" key={r.key}>
              <div>
                <b>{ABOUT[r.key]?.[1] ?? r.key}</b>
                <span className="muted small">{ABOUT[r.key]?.[2]} <code>{r.key}</code> · changed {when(r.updated_at)}</span>
              </div>
              {editing?.key === r.key ? (
                <div className="edit">
                  <textarea aria-label={'New value for ' + r.key} value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(10, text.split('\n').length + 1)} spellCheck={false} autoFocus />
                  {problem && <Notice>{problem}</Notice>}
                  <div className="row end"><button className="btn small" onClick={() => setEditing(null)}>Cancel</button><button className="btn small primary" onClick={review}>Review change</button></div>
                </div>
              ) : (
                <div className="row"><code className="value">{show(r.value)}</code>{mayEdit && <button className="btn small" onClick={() => start(r)}>Change</button>}</div>
              )}
            </div>
          ))}
        </div>
      ))}
      {editing && confirm !== undefined && (
        <Confirm title="Change this setting?" confirmLabel="Yes, change it" danger={MONEY_GROUPS.includes(ABOUT[editing.key]?.[0] ?? '')} busy={busy} onConfirm={save} onCancel={() => setConfirm(undefined)}>
          <p><b>{ABOUT[editing.key]?.[1] ?? editing.key}</b></p>
          <p>From <code>{show(editing.value)}</code></p>
          <p>To <code>{show(confirm)}</code></p>
          <p className="muted">It applies to everyone straight away{MONEY_GROUPS.includes(ABOUT[editing.key]?.[0] ?? '') ? ' and affects money' : ''}.</p>
        </Confirm>
      )}
    </Page>
  );
}
