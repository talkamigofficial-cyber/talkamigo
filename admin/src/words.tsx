// Plain words for things the database stores as short codes: what happened (audit log), and what a role may do.
// Nothing here is shown as code: an unknown code is turned into ordinary words ("cash_outs.status" → "Cash outs: status").
import { money, when } from './ui';
import { settingLabel, settingSay } from './pages/Settings';

type J = Record<string, unknown> | null | undefined;
const ACTIONS: Record<string, string> = {
  'admin.sign_in': 'Signed in to the admin site', 'auth.login': 'Signed in', 'auth.factor.insert': 'Started setting up two-step sign-in', 'auth.factor.update': 'Finished setting up two-step sign-in',
  'auth.factor.delete': 'Removed a two-step sign-in', 'app_config.insert': 'Added an app setting', 'app_config.update': 'Changed an app setting', 'app_config.delete': 'Removed an app setting',
  'staff.added': 'Added a team member', 'staff.changed': 'Changed a team member', 'staff.linked': 'Team member signed in for the first time', 'staff.two_step_reset': "Reset a team member's two-step sign-in",
  'profile.role': 'Changed account type', 'profile.teacher': 'Changed teacher status', 'profile.plan': 'Changed plan', 'user.suspended': 'Suspended an account', 'user.unsuspended': 'Lifted a suspension',
  'user.plan': 'Changed plan', 'user.is_teacher': 'Changed teacher status', 'cash_outs.created': 'Cash-out requested', 'cash_outs.status': 'Cash-out moved on', 'teacher_payouts.created': 'Teacher payout started',
  'teacher_payouts.status': 'Teacher payout moved on', 'website.created': 'Created website content', 'website.saved': 'Saved a website draft', 'website.published': 'Published on the website',
  'website.unpublished': 'Took down from the website', 'website.archived': 'Archived website content', 'website.publish_scheduled': 'Published at its planned time', 'website.settings': 'Changed website settings',
  'enquiry.answered': 'Marked a message answered', 'enquiry.closed': 'Closed a message', 'enquiry.new': 'Reopened a message', 'email.sent': 'Sent an email', 'email.failed': 'Email could not be sent', 'email.test': 'Email to a test person (not sent)', 'email_text.saved': 'Changed an email text', 'email_text.removed': 'Removed an email text',
  'report.resolved': 'Dealt with a report', 'report.dismissed': 'Dismissed a report', 'report.reviewing': 'Started reviewing a report', 'report.open': 'Reopened a report',
};
const VALUES: Record<string, string> = { review: 'Waiting for review', sending: 'Being sent', sent: 'Sent', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled', declined: 'Declined', standard: 'Standard', plus: 'Plus', infinity: 'Infinity',
  user: 'Member', team: 'Team', owner: 'Owner', admin: 'Admin', finance: 'Finance', moderator: 'Moderator', support: 'Support', editor: 'Editor', translator: 'Translator', analyst: 'Analyst',
  totp: 'Authenticator app', verified: 'Ready', unverified: 'Not finished', aal1: 'Email code only', aal2: 'Email code + app code', true: 'Yes', false: 'No' };
const FIELDS: Record<string, string> = { status: 'Status', role: 'Role', active: 'Active', plan: 'Plan', is_teacher: 'Teacher', failure: 'Problem', reason: 'Reason', until: 'Until', days: 'Days', note: 'Note', type: 'Kind',
  ip: 'Internet address', level: 'Sign-in level', device: 'Device', subject: 'Subject', about: 'About', title: 'Title', slug: 'Page address', kind: 'Kind', coins: 'Coins', price: 'Price', name: 'Name', value: 'Value' };
const HIDE = new Set(['email_id', 'currency', 'id', 'about']);
const words = (code: string) => { const t = code.replace(/[._]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

export const actionName = (a: string) => ACTIONS[a] ?? words(a.replace('.', ': '));
function device(ua: string) {
  const what = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android phone' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows computer' : /Linux/.test(ua) ? 'Linux computer' : 'Unknown device';
  const app = /CriOS|Chrome\//.test(ua) && !/Edg\//.test(ua) ? 'Chrome' : /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : '';
  return app ? `${what}, ${app}` : what;
}
function value(k: string, v: unknown, all: Record<string, unknown>): string {
  if (v === null || v === undefined || v === '') return 'none';
  if (k === 'amount_minor') return money(Number(v), String(all.currency ?? 'eur'));
  if (k === 'device') return device(String(v));
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string') return VALUES[v] ?? (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v) ? when(v) : v);
  if (typeof v === 'number') return v.toLocaleString();
  return Array.isArray(v) ? v.map((x) => value('', x, all)).join(', ') : Object.entries(v as object).map(([a, b]) => `${FIELDS[a] ?? words(a)} ${value(a, b, v as Record<string, unknown>)}`).join(', ');
}
const pairs = (o: J) => Object.entries(o ?? {}).filter(([k]) => !HIDE.has(k)).map(([k, v]) => [k === 'amount_minor' ? 'Amount' : FIELDS[k] ?? words(k), value(k, v, o!)] as [string, string]);

// "What it was about" in plain words: a setting's name instead of its code; long ids are left out.
export function targetName(action: string, target: string | null): string {
  if (!target) return '—';
  if (action.startsWith('app_config.')) return settingLabel(target);
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(target)) return action.startsWith('cash_outs') ? 'A cash-out' : action.startsWith('teacher_payouts') ? 'A teacher payout' : action.startsWith('auth.') ? 'Their own sign-in'
    : action.startsWith('website') ? 'Website content' : action.startsWith('enquiry') ? 'A website message' : action.startsWith('report') ? 'A report' : 'A member';
  return target;
}
// The change itself: "Status: Being sent → Cancelled".
export function Change({ action, target, before, after }: { action: string; target: string | null; before: unknown; after: unknown }) {
  if (before == null && after == null) return <>—</>;
  if (action.startsWith('app_config.') && target) {
    const b = (before as J)?.value, a = (after as J)?.value;
    return <span className="change">{b !== undefined && <s>{settingSay(target, b)}</s>}{a !== undefined && <b>{settingSay(target, a)}</b>}</span>;
  }
  const b = new Map(pairs(before as J)), a = pairs(after as J);
  const keys = [...new Set([...a.map(([k]) => k), ...b.keys()])];
  return (
    <span className="change">
      {keys.map((k) => { const was = b.get(k), now = a.find(([x]) => x === k)?.[1];
        return <span key={k}><i>{k}:</i> {was !== undefined && was !== now && <s>{was}</s>} {now !== undefined ? <b>{now}</b> : <b>removed</b>}</span>; })}
    </span>
  );
}

const PERMS: Record<string, string> = {
  'audit.read': 'See the audit log', 'config.read': 'See app settings', 'config.write': 'Change app settings', 'users.read': 'Look up members', 'users.write': 'Change plans and teacher status',
  'money.read': 'See money pages', 'money.approve': 'Approve cash-outs and payouts', 'moderation.read': 'See reports', 'moderation.act': 'Act on reports and suspend accounts',
  'support.read': 'See messages from the website', 'support.act': 'Answer messages and email members', 'content.read': 'See in-app content', 'content.edit': 'Edit in-app content',
  'website.read': 'See website content', 'website.edit': 'Edit website drafts', 'website.publish': 'Publish on the website', 'website.translate': 'Translate website content',
  'analytics.read': 'See numbers and charts', 'staff.manage': 'Manage the team', '*': 'Everything, including managing the team',
};
export const permName = (p: string) => PERMS[p] ?? words(p);
// A stored record (for example what came with a report) as a short list instead of raw data.
export function Facts({ data }: { data: unknown }) {
  if (data == null) return null;
  if (typeof data !== 'object') return <span>{String(data)}</span>;
  return <dl className="facts">{pairs(data as J).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

// People-facing names for stored codes.
let regionNames: Intl.DisplayNames | null = null, langNames: Intl.DisplayNames | null = null;
try { regionNames = new Intl.DisplayNames(undefined, { type: 'region' }); langNames = new Intl.DisplayNames(undefined, { type: 'language' }); } catch { /* older browser: codes are shown */ }
export const countryName = (c?: string | null) => { try { return (c && regionNames?.of(c.toUpperCase())) || c || '—'; } catch { return c ?? '—'; } };
export const languageName = (c?: string | null) => { try { const n = c && langNames?.of(c); return n ? n.charAt(0).toUpperCase() + n.slice(1) : c ?? '—'; } catch { return c ?? '—'; } };
export const planName = (p?: string | null) => ({ standard: 'Standard (free)', plus: 'Plus', infinity: 'Infinity' } as Record<string, string>)[p ?? ''] ?? p ?? '—';
export const cap = (t?: string | null) => (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ') : '—');
const MOVES: Record<string, string> = { purchase: 'Bought coins', gift_sent: 'Sent a gift', gift_received: 'Received a gift', diamond_to_coin: 'Turned Diamonds into Coins', cashout: 'Asked for a cash-out', cashout_return: 'Cash-out cancelled: Diamonds returned',
  refund_clawback: 'Refund: taken back', admin_adjust: 'Adjusted by the team', boost: 'Paid for a boost', frame: 'Bought a profile frame', tour_bonus: 'Welcome tour bonus', lesson_sale: 'Lesson sale', teacher_payout: 'Teacher payout' };
export const moveName = (k: string) => MOVES[k] ?? cap(k);
export const signInName = (m?: string | null) => ({ email: 'Email code', google: 'Google', apple: 'Apple', phone: 'Phone number' } as Record<string, string>)[m ?? ''] ?? cap(m);
export const PERIODS: Record<string, string> = { week: 'a week', month: 'a month', year: 'a year', once: 'once (lifetime)', weekly: 'a week', monthly: 'a month', yearly: 'a year', lifetime: 'once (lifetime)' };
