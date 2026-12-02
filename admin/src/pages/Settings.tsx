// App settings = the numbers and switches the app and server read (no app update needed).
// Every setting is shown and edited in plain words: switches, amounts with their unit, lists as tags. No code is shown.
import { useMemo, useState, type ReactNode } from 'react';
import { can, explain, rpc, supabase, type Me } from '../api';
import { Confirm, Notice, Page, money, num, useLoad, when } from '../ui';
import { Icon } from '../icons';

type Row = { key: string; value: unknown; updated_at: string };
type Kind = { t: 'switch' } | { t: 'number'; unit?: string; min?: number; max?: number } | { t: 'hours' } | { t: 'minutes' } | { t: 'money' } | { t: 'words' } | { t: 'countries' }
  | { t: 'byplan'; unit?: string } | { t: 'numbers'; unit: string } | { t: 'choice'; options: [string, string][] } | { t: 'boosts' } | { t: 'tiers' } | { t: 'raw' };
type Info = { group: string; label: string; help: string; kind: Kind };
const S = (group: string, label: string, help: string, kind: Kind): Info => ({ group, label, help, kind });

const GROUPS: Record<string, [icon: string, about: string]> = {
  'Accounts': ['users', 'Rules for signing up and for usernames.'],
  'Sign-up reminders': ['mail', 'Emails to people who started signing up and did not finish.'],
  'Rooms': ['clock', 'Limits for talk rooms and live rooms.'],
  'Gifts and boosts': ['gift', 'How gifts turn into Diamonds, safety limits and boost prices.'],
  'Lesson earnings': ['cap', 'What teachers earn from paid lessons and when they are paid.'],
  'Diamond cash-outs': ['wallet', 'Rules for turning Diamonds into money.'],
  'Team security': ['shield', 'How the team signs in to this site. Only an owner can change these.'],
  'Other': ['sliders', 'Settings that do not have a description yet.'],
};
const ABOUT: Record<string, Info> = {
  min_age: S('Accounts', 'Minimum age', 'Younger people cannot create an account. Checked by the server.', { t: 'number', unit: 'years', min: 13, max: 99 }),
  username_change_days: S('Accounts', 'Wait between username changes', 'How long someone must wait before changing their @username again.', { t: 'number', unit: 'days', min: 0, max: 3650 }),
  max_native_languages: S('Accounts', 'Native languages allowed', 'How many languages a person can list as spoken fluently.', { t: 'number', unit: 'languages', min: 1, max: 10 }),
  max_learning_languages: S('Accounts', 'Learning languages allowed', 'How many languages a person can learn at once, by plan.', { t: 'byplan', unit: 'languages' }),
  reserved_usernames: S('Accounts', 'Usernames nobody can take', 'Protects official-looking names such as "support" or "talkamigo".', { t: 'words' }),
  signup_reminders_on: S('Sign-up reminders', 'Send reminder emails', 'When on, people who did not finish sign-up get a short reminder.', { t: 'switch' }),
  signup_reminder_hours: S('Sign-up reminders', 'When reminders are sent', 'Hours after the person started signing up. One email per number.', { t: 'numbers', unit: 'hours' }),
  room_daily_seconds_standard: S('Rooms', 'Room time per day (Standard)', 'How long a Standard member can keep rooms open each day. Plus and Infinity have no limit.', { t: 'hours' }),
  stage_seats: S('Rooms', 'Seats on stage', 'How many people can speak on stage in a talk room, by the host\'s plan.', { t: 'byplan', unit: 'seats' }),
  diamond_rate_pct: S('Gifts and boosts', 'Diamonds the receiver gets', 'Share of a gift\'s coin price that becomes Diamonds for the person who receives it.', { t: 'number', unit: '%', min: 0, max: 100 }),
  gift_daily_limit_coins: S('Gifts and boosts', 'Daily gift limit', 'The most coins one person can send as gifts in a day.', { t: 'number', unit: 'coins', min: 0 }),
  gift_confirm_from_coins: S('Gifts and boosts', 'Ask "are you sure?" from', 'Gifts of this size or more need a second tap.', { t: 'number', unit: 'coins', min: 0 }),
  gift_secure_from_coins: S('Gifts and boosts', 'Ask for Face ID or PIN from', 'Gifts of this size or more need Face ID or the payment PIN.', { t: 'number', unit: 'coins', min: 0 }),
  boost_prices: S('Gifts and boosts', 'Boost prices and lengths', 'What each boost costs and how long it lasts.', { t: 'boosts' }),
  lesson_price_minor: S('Lesson earnings', 'Lesson price', 'The price used to work out teacher earnings. The price people see comes from the App Store.', { t: 'money' }),
  teacher_share_pct: S('Lesson earnings', "Teacher's share", 'Of what is left after the store fee and VAT.', { t: 'number', unit: '%', min: 0, max: 100 }),
  store_fee_pct: S('Lesson earnings', 'Store fee', 'What Apple or Google keep from each sale.', { t: 'number', unit: '%', min: 0, max: 100 }),
  vat_pct_estimate: S('Lesson earnings', 'VAT (estimate)', 'Sales tax taken off before sharing with the teacher.', { t: 'number', unit: '%', min: 0, max: 100 }),
  teacher_earning_hold_days: S('Lesson earnings', 'Wait before earnings can be paid', 'Days a lesson\'s earnings are held (covers refunds). 0 = no wait.', { t: 'number', unit: 'days', min: 0, max: 365 }),
  teacher_payout_min_minor: S('Lesson earnings', 'Smallest payout', 'Teachers are paid once they have at least this much ready.', { t: 'money' }),
  earnings_currency: S('Lesson earnings', 'Currency teachers earn in', '', { t: 'choice', options: [['eur', 'Euro (€)'], ['gbp', 'British pound (£)'], ['chf', 'Swiss franc (CHF)'], ['usd', 'US dollar ($)']] }),
  test_payments_on: S('Lesson earnings', 'Test payments (fake money)', 'When on, lesson sales and payouts use fake money. Must be turned off before real money.', { t: 'switch' }),
  diamond_hold_days: S('Diamond cash-outs', 'Wait before Diamonds can be cashed out', 'Days received Diamonds stay "pending". Protects against refunds and fraud.', { t: 'number', unit: 'days', min: 0, max: 365 }),
  cashouts_per_month: S('Diamond cash-outs', 'Cash-outs allowed per month', 'Per person.', { t: 'number', unit: '', min: 0, max: 31 }),
  cashout_auto_approve_minor: S('Diamond cash-outs', 'Approve automatically below', 'Cash-outs under this amount are approved without the team. 0 = the team reviews every one.', { t: 'money' }),
  cashout_tiers: S('Diamond cash-outs', 'Cash-out amounts', 'How much money each amount of Diamonds is worth, per currency.', { t: 'tiers' }),
  cashout_countries: S('Diamond cash-outs', 'Countries that can cash out', 'People elsewhere keep their Diamonds and see "coming soon".', { t: 'countries' }),
  admin_two_step_required: S('Team security', 'Two-step sign-in for everyone', 'When on, nobody on the team gets in without an authenticator app.', { t: 'switch' }),
  admin_emails_per_hour: S('Team security', 'Emails one team member can send per hour', 'A safety limit on emails sent to members from this site.', { t: 'number', unit: 'emails', min: 1, max: 500 }),
  admin_recheck_seconds: S('Team security', 'Ask for a fresh code after', 'Money, prices, settings and team changes ask for a new authenticator code after this long.', { t: 'minutes' }),
};
const MONEY_GROUPS = ['Diamond cash-outs', 'Lesson earnings'];
const PLANS: [string, string][] = [['standard', 'Standard'], ['plus', 'Plus'], ['infinity', 'Infinity']];
const BOOST_NAMES: Record<string, string> = { profile: 'Profile boost', room: 'Talk room boost', live: 'Live room boost', flick: 'Flick boost' };
let regions: Intl.DisplayNames | null = null; try { regions = new Intl.DisplayNames(undefined, { type: 'region' }); } catch { /* codes are shown instead */ }
const country = (c: string) => { try { return regions?.of(c) ?? c; } catch { return c; } };
const ALL = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KM KR KW KZ LA LB LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PT PY QA RO RS RU RW SA SC SD SE SG SI SK SL SM SN SO SR SV SY SZ TD TG TH TJ TM TN TR TT TW TZ UA UG US UY UZ VE VN YE ZA ZM ZW'.split(' ');
const plural = (n: number, unit: string) => (unit === '%' ? n + '%' : unit ? `${num(n)} ${n === 1 ? unit.replace(/s$/, '') : unit}` : num(n));
const hours = (sec: number) => { const h = sec / 3600; return h >= 1 ? plural(Math.round(h * 100) / 100, 'hours') : plural(Math.round(sec / 60), 'minutes'); };
type Obj = Record<string, unknown>;

// A setting's value as a sentence (used in the confirmation and for search).
function say(info: Info | undefined, v: unknown, cur: string): string {
  const k = info?.kind;
  if (!k || k.t === 'raw') return typeof v === 'string' ? v : JSON.stringify(v);
  if (k.t === 'switch') return v ? 'On' : 'Off';
  if (k.t === 'number') return plural(Number(v), k.unit ?? '');
  if (k.t === 'hours') return hours(Number(v));
  if (k.t === 'minutes') return plural(Math.round(Number(v) / 60), 'minutes');
  if (k.t === 'money') return money(Number(v), cur);
  if (k.t === 'words') return (v as string[]).join(', ');
  if (k.t === 'countries') return (v as string[]).map(country).join(', ');
  if (k.t === 'byplan') return PLANS.map(([p, l]) => `${l} ${num(Number((v as Obj)[p]))}`).join(' · ');
  if (k.t === 'numbers') return (v as number[]).map((n) => plural(n, k.unit)).join(', then ');
  if (k.t === 'choice') return k.options.find(([o]) => o === v)?.[1] ?? String(v);
  if (k.t === 'boosts') return Object.entries(v as Record<string, { coins: number; minutes: number }>).map(([n, b]) => `${BOOST_NAMES[n] ?? n}: ${num(b.coins)} coins for ${b.minutes} min`).join(' · ');
  if (k.t === 'tiers') return Object.entries(v as Record<string, [number, number][]>).map(([c, rows]) => rows.map(([d, m]) => `${num(d)} Diamonds = ${money(m, c)}`).join(', ')).join(' · ');
  return JSON.stringify(v);
}

function Shown({ info, v, cur }: { info: Info | undefined; v: unknown; cur: string }) {
  const k = info?.kind;
  if (k?.t === 'switch') return <span className={'pill ' + (v ? 'ok' : 'grey')}>{v ? 'On' : 'Off'}</span>;
  if (k?.t === 'words') return <span className="chips">{(v as string[]).map((w) => <span className="chip" key={w}>{w}</span>)}</span>;
  if (k?.t === 'countries') return <span className="chips">{(v as string[]).map((c) => <span className="chip" key={c}>{country(c)}</span>)}</span>;
  if (k?.t === 'byplan') return <span className="chips">{PLANS.map(([p, l]) => <span className="chip" key={p}>{l} <b>{num(Number((v as Obj)[p]))}</b></span>)}</span>;
  if (k?.t === 'boosts') return <table className="mini"><tbody>{Object.entries(v as Record<string, { coins: number; minutes: number }>).map(([n, b]) => <tr key={n}><td>{BOOST_NAMES[n] ?? n}</td><td><b>{num(b.coins)}</b> coins</td><td>{b.minutes} min</td></tr>)}</tbody></table>;
  if (k?.t === 'tiers') return <div className="tiers">{Object.entries(v as Record<string, [number, number][]>).map(([c, rows]) => <table className="mini" key={c}><tbody>{rows.map(([d, m]) => <tr key={d}><td>{num(d)} Diamonds</td><td><b>{money(m, c)}</b></td></tr>)}</tbody></table>)}</div>;
  return <b className="bigval">{say(info, v, cur)}</b>;
}

// The editor for one setting. It keeps a draft in the same shape as the stored value and reports problems in words.
function Editor({ info, draft, set, cur }: { info: Info | undefined; draft: unknown; set: (v: unknown) => void; cur: string }) {
  const k = info?.kind ?? { t: 'raw' as const }; const [add, setAdd] = useState('');
  const n = (v: unknown) => (v === '' || v === null || Number.isNaN(Number(v)) ? '' : Number(v));
  if (k.t === 'switch') return <div className="seg" role="group">{[true, false].map((b) => <button type="button" key={String(b)} aria-pressed={draft === b} onClick={() => set(b)}>{b ? 'On' : 'Off'}</button>)}</div>;
  if (k.t === 'number') return <span className="unit"><input type="number" inputMode="decimal" aria-label={info!.label} value={n(draft)} min={k.min} max={k.max} onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value))} autoFocus /><i>{k.unit}</i></span>;
  if (k.t === 'hours') return <span className="unit"><input type="number" inputMode="decimal" step="0.5" aria-label={info!.label} value={draft === '' ? '' : Number(draft) / 3600} min={0} onChange={(e) => set(e.target.value === '' ? '' : Math.round(Number(e.target.value) * 3600))} autoFocus /><i>hours</i></span>;
  if (k.t === 'minutes') return <span className="unit"><input type="number" inputMode="numeric" aria-label={info!.label} value={draft === '' ? '' : Number(draft) / 60} min={1} max={60} onChange={(e) => set(e.target.value === '' ? '' : Math.round(Number(e.target.value) * 60))} autoFocus /><i>minutes</i></span>;
  if (k.t === 'money') return <span className="unit"><input type="number" inputMode="decimal" step="0.01" aria-label={info!.label} value={draft === '' ? '' : Number(draft) / 100} min={0} onChange={(e) => set(e.target.value === '' ? '' : Math.round(Number(e.target.value) * 100))} autoFocus /><i>{cur.toUpperCase()}</i></span>;
  if (k.t === 'choice') return <select aria-label={info!.label} value={String(draft)} onChange={(e) => set(e.target.value)}>{k.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>;
  if (k.t === 'byplan') return <div className="formgrid">{PLANS.map(([p, l]) => <label key={p}>{l}<input type="number" inputMode="numeric" min={0} value={n((draft as Obj)[p])} onChange={(e) => set({ ...(draft as Obj), [p]: e.target.value === '' ? '' : Number(e.target.value) })} /></label>)}</div>;
  if (k.t === 'words' || k.t === 'countries' || k.t === 'numbers') {
    const list = draft as (string | number)[];
    const put = () => {
      const raw = add.trim(); if (!raw) return;
      let item: string | number = raw.toLowerCase();
      if (k.t === 'numbers') { item = Number(raw); if (!Number.isFinite(item) || item <= 0) return; }
      if (k.t === 'countries') { const up = raw.toUpperCase(); const hit = ALL.find((c) => c === up) ?? ALL.find((c) => country(c).toLowerCase() === raw.toLowerCase()); if (!hit) return; item = hit; }
      if (!list.includes(item)) set(k.t === 'numbers' ? [...list, item].sort((a, b) => Number(a) - Number(b)) : [...list, item]);
      setAdd('');
    };
    return (
      <div>
        <span className="chips">{list.map((w) => <span className="chip" key={w}>{k.t === 'countries' ? country(String(w)) : k.t === 'numbers' ? plural(Number(w), k.unit) : w}<button type="button" aria-label={'Remove ' + w} onClick={() => set(list.filter((x) => x !== w))}><Icon name="x" size={12} /></button></span>)}{list.length === 0 && <span className="muted">Nothing in the list.</span>}</span>
        <div className="row" style={{ marginTop: 10 }}>
          <input aria-label="Add to the list" list={k.t === 'countries' ? 'all-countries' : undefined} placeholder={k.t === 'countries' ? 'Type a country' : k.t === 'numbers' ? 'Number of ' + k.unit : 'Type a word'} inputMode={k.t === 'numbers' ? 'numeric' : undefined} value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); put(); } }} />
          <button type="button" className="btn small" onClick={put}><Icon name="plus" size={14} />Add</button>
        </div>
        {k.t === 'countries' && <datalist id="all-countries">{ALL.filter((c) => !list.includes(c)).map((c) => <option key={c} value={country(c)} />)}</datalist>}
      </div>
    );
  }
  if (k.t === 'boosts') { const d = draft as Record<string, { coins: number | ''; minutes: number | '' }>;
    return <table className="mini edit"><thead><tr><th>Boost</th><th>Coins</th><th>Minutes</th></tr></thead><tbody>{Object.entries(d).map(([name, b]) => <tr key={name}><td>{BOOST_NAMES[name] ?? name}</td>
      {(['coins', 'minutes'] as const).map((f) => <td key={f}><input type="number" inputMode="numeric" min={1} aria-label={`${BOOST_NAMES[name] ?? name} ${f}`} value={n(b[f])} onChange={(e) => set({ ...d, [name]: { ...b, [f]: e.target.value === '' ? '' : Number(e.target.value) } })} /></td>)}</tr>)}</tbody></table>; }
  if (k.t === 'tiers') { const d = draft as Record<string, [number | '', number | ''][]>;
    return <div className="tiers">{Object.entries(d).map(([c, rows]) => <table className="mini edit" key={c}><thead><tr><th>Diamonds</th><th>Pays ({c.toUpperCase()})</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>
      <td><input type="number" inputMode="numeric" min={1} aria-label={`${c} Diamonds ${i + 1}`} value={n(r[0])} onChange={(e) => set({ ...d, [c]: rows.map((x, j) => (j === i ? [e.target.value === '' ? '' : Number(e.target.value), x[1]] : x)) })} /></td>
      <td><input type="number" inputMode="decimal" step="0.01" min={0} aria-label={`${c} amount ${i + 1}`} value={r[1] === '' ? '' : Number(r[1]) / 100} onChange={(e) => set({ ...d, [c]: rows.map((x, j) => (j === i ? [x[0], e.target.value === '' ? '' : Math.round(Number(e.target.value) * 100)] : x)) })} /></td></tr>)}</tbody></table>)}</div>; }
  return <textarea aria-label="Value" value={String(draft)} onChange={(e) => set(e.target.value)} rows={4} spellCheck={false} />;
}

// Says what is wrong with a draft in plain words ('' = fine).
function problemWith(info: Info | undefined, draft: unknown): string {
  const k = info?.kind ?? { t: 'raw' as const };
  const bad = (v: unknown) => v === '' || v === null || typeof v !== 'number' || !Number.isFinite(v) || v < 0;
  if (k.t === 'number') { if (bad(draft)) return 'Type a number (0 or more).'; if (k.min !== undefined && (draft as number) < k.min) return `This can't be lower than ${k.min}.`; if (k.max !== undefined && (draft as number) > k.max) return `This can't be higher than ${k.max}.`; if (!Number.isInteger(draft)) return 'Use a whole number.'; }
  if (k.t === 'hours' || k.t === 'money') { if (bad(draft)) return 'Type an amount (0 or more).'; }
  if (k.t === 'minutes') { if (bad(draft) || (draft as number) < 60 || (draft as number) > 3600) return 'Choose between 1 and 60 minutes.'; }
  if (k.t === 'byplan' && PLANS.some(([p]) => bad((draft as Obj)[p]) || !Number.isInteger((draft as Obj)[p]))) return 'Every plan needs a whole number.';
  if ((k.t === 'words' || k.t === 'countries' || k.t === 'numbers') && (draft as unknown[]).length === 0) return 'The list needs at least one entry.';
  if (k.t === 'boosts' && Object.values(draft as Record<string, { coins: unknown; minutes: unknown }>).some((b) => bad(b.coins) || bad(b.minutes) || b.coins === 0 || b.minutes === 0 || !Number.isInteger(b.coins) || !Number.isInteger(b.minutes))) return 'Every boost needs a price in coins and a length in minutes (whole numbers above 0).';
  if (k.t === 'tiers' && Object.values(draft as Record<string, [unknown, unknown][]>).some((rows) => rows.some(([d, m]) => bad(d) || bad(m) || d === 0 || m === 0))) return 'Every line needs a number of Diamonds and an amount above 0.';
  return '';
}

export function Settings({ me }: { me: Me }) {
  const { data, error, reload } = useLoad(async () => {
    const { data, error } = await supabase.from('app_config').select('key,value,updated_at').order('key');
    if (error) throw error;
    return data as Row[];
  }, []);
  const [editing, setEditing] = useState<Row | null>(null);
  const [draft, setDraft] = useState<unknown>(null);
  const [confirm, setConfirm] = useState<unknown>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState('');
  const [find, setFind] = useState('');
  const mayEdit = can(me, 'config.write'), owner = can(me, 'staff.manage');
  const cur = String(data?.find((r) => r.key === 'earnings_currency')?.value ?? 'eur');
  const info = (r: Row): Info => ABOUT[r.key] ?? { group: 'Other', label: r.key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), help: '', kind: { t: 'raw' } };

  const groups = useMemo(() => {
    const out = new Map<string, Row[]>(Object.keys(GROUPS).map((g) => [g, []]));
    const q = find.trim().toLowerCase();
    for (const r of data ?? []) { const i = info(r); if (q && !(i.label + ' ' + i.help + ' ' + i.group + ' ' + say(i, r.value, cur)).toLowerCase().includes(q)) continue; out.get(i.group)?.push(r) ?? out.set(i.group, [r]); }
    for (const rows of out.values()) rows.sort((a, b) => Object.keys(ABOUT).indexOf(a.key) - Object.keys(ABOUT).indexOf(b.key));
    return [...out].filter(([, rows]) => rows.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, find, cur]);

  function start(r: Row) { const i = info(r); setEditing(r); setDraft(i.kind.t === 'raw' ? JSON.stringify(r.value, null, 2) : structuredClone(r.value)); setProblem(''); setSaved(''); }
  function review() {
    const i = info(editing!); let v = draft;
    if (i.kind.t === 'raw') { try { v = JSON.parse(String(draft)); } catch { return setProblem('This value is not written correctly. Ask the developer before changing it.'); }
      if (v === null || typeof v !== typeof editing!.value || Array.isArray(v) !== Array.isArray(editing!.value)) return setProblem('The new value must be the same kind as the current one.'); }
    const p = problemWith(i, v); if (p) return setProblem(p);
    if (JSON.stringify(v) === JSON.stringify(editing!.value)) return setProblem('Nothing has changed.');
    setProblem(''); setConfirm(v);
  }
  async function save() {
    setBusy(true);
    try {
      await rpc('admin_config_set', { p_key: editing!.key, p_value: confirm });
      setSaved(`Saved “${info(editing!).label}”. The change is in the audit log.`);
      setEditing(null); setConfirm(undefined); await reload();
    } catch (e) { setProblem(explain(e)); setConfirm(undefined); }
    setBusy(false);
  }
  const locked = (r: Row) => r.key.startsWith('admin_') && !owner;
  const jump = (g: string) => document.getElementById('set-' + g.replace(/\W+/g, '-'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <Page title="App settings" about="The rules the app follows. A change applies straight away, with no app update, and is written to the audit log.">
      {error && <Notice>{error}</Notice>}
      {saved && <Notice kind="ok">{saved}</Notice>}
      {!mayEdit && <Notice kind="info">Your role can see these settings but not change them.</Notice>}
      <div className="toolbar">
        <input type="search" aria-label="Search settings" placeholder="Search settings, for example “cash-out” or “username”" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="chips jump">{groups.map(([g]) => <button type="button" className="chip" key={g} onClick={() => jump(g)}><Icon name={GROUPS[g]?.[0] ?? 'sliders'} size={14} />{g}</button>)}</div>
      </div>
      {data && groups.length === 0 && <p className="muted">No setting matches that search.</p>}
      {groups.map(([g, rows]) => (
        <section className="card settings" key={g} id={'set-' + g.replace(/\W+/g, '-')}>
          <header><span className="tic"><Icon name={GROUPS[g]?.[0] ?? 'sliders'} /></span><div><h2>{g}{MONEY_GROUPS.includes(g) && <span className="pill grey">Money</span>}</h2><p className="muted small">{GROUPS[g]?.[1]}</p></div></header>
          {rows.map((r) => { const i = info(r); const open = editing?.key === r.key; return (
            <div className={'setting' + (open ? ' open' : '')} key={r.key}>
              <div><b>{i.label}</b>{i.help && <span className="muted small">{i.help}</span>}<span className="muted small faint">Last changed {when(r.updated_at)}</span></div>
              {open ? (
                <div className="edit">
                  <Editor info={i} draft={draft} set={(v) => { setDraft(v); setProblem(''); }} cur={cur} />
                  {problem && <Notice>{problem}</Notice>}
                  <div className="row end"><button className="btn small" onClick={() => setEditing(null)}>Cancel</button><button className="btn small primary" onClick={review}>Review change</button></div>
                </div>
              ) : (
                <div className="valuebox"><Shown info={i} v={r.value} cur={cur} />{mayEdit && !locked(r) && <button className="btn small" onClick={() => start(r)}><Icon name="edit" size={14} />Change</button>}{mayEdit && locked(r) && <span className="muted small">Owner only</span>}</div>
              )}
            </div>); })}
        </section>
      ))}
      {editing && confirm !== undefined && (
        <Confirm title="Change this setting?" confirmLabel="Yes, change it" danger={MONEY_GROUPS.includes(info(editing).group)} busy={busy} onConfirm={save} onCancel={() => setConfirm(undefined)}>
          <p><b>{info(editing).label}</b></p>
          <Diff from={say(info(editing), editing.value, cur)} to={say(info(editing), confirm, cur)} />
          <p className="muted">It applies to everyone straight away{MONEY_GROUPS.includes(info(editing).group) ? ' and affects money' : ''}.</p>
        </Confirm>
      )}
    </Page>
  );
}
function Diff({ from, to }: { from: string; to: string }): ReactNode {
  return <div className="diff"><p><span className="muted small">Now</span><span>From {from}</span></p><p><span className="muted small">New</span><b>To {to}</b></p></div>;
}
// For other pages (audit log): a setting's name and value in the same plain words as this page.
export const settingLabel = (key: string) => ABOUT[key]?.label ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const settingSay = (key: string, v: unknown) => { try { return say(ABOUT[key], v, 'eur'); } catch { return String(v); } };
