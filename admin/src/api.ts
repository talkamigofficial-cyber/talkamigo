// The only door to the backend. The session lives in the browser tab (gone when the browser closes).
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

export type Me = { email: string; role: string; role_label: string; permissions: string[]; display_name: string | null };
export const can = (me: Me | null, perm: string) => !!me && (me.permissions.includes('*') || me.permissions.includes(perm));

const MESSAGES: Record<string, string> = {
  not_allowed: "You don't have permission to do that.",
  not_yourself: "You can't change your own access. Ask another owner.",
  owner_only: 'Only an owner can give or remove the owner role.',
  last_owner: 'There must always be one active owner.',
  unknown_role: 'That role does not exist.',
  unknown_key: 'That setting does not exist.',
  value_required: 'A value is required.',
  reason_required: 'Please write a short reason (at least 5 characters). It is kept in the audit log.',
  not_in_review: 'This cash-out is no longer waiting for a decision. Refresh the page.',
  not_your_own: "You can't decide on your own cash-out. Ask another team member.",
  payout_account_not_ready: "This person's payout account is not ready yet, so the money can't be sent.",
  negative_balance: "This person's Diamond balance is below zero. Check their history before paying.",
  not_sending: 'This cash-out is not stuck any more. Refresh the page.',
  unknown_result: "We could not confirm whether Stripe sent the money. Nothing was sent twice. Use 'Check with Stripe' in a minute.",
  team_only: "You don't have permission to do that.",
  is_staff: 'This person is on the team. Remove their team access first.',
  already_suspended: 'This account is already suspended.',
  not_suspended: 'This account is not suspended.',
  no_such_user: 'This account no longer exists.',
  no_profile: 'This person has not finished signing up yet.',
  no_change: 'That is already the current value.',
  bad_days: 'Choose between 1 and 3650 days.',
  not_configured: 'Stripe is not connected on this backend.',
  not_open: 'This report has already been decided. Refresh the page.',
  not_found: 'That no longer exists. Refresh the page.',
  too_big: 'That is too large to save.',
  fresh_code_needed: 'For safety this needs a fresh code from your authenticator app. Please try again.',
  email_name_check: 'Give the message a name of 3 to 60 characters.',
  email_text_check: 'The subject needs 3 to 150 characters and the message 10 to 4,000.',
  email_auto_blank: 'An automatic email cannot contain [square brackets]: nobody is there to fill them in.',
  email_too_many_templates: 'There are already a lot of messages. Remove one you no longer use first.',
  too_many_emails: 'You have sent a lot of emails in the last hour. Wait a little, then try again.',
  no_email: 'This person has no email address on their account (they sign in another way).',
  unfilled: 'Replace the words in [square brackets] with your own before sending.',
  bad_subject: 'The subject needs between 3 and 150 characters.',
  bad_message: 'The message needs between 10 and 4,000 characters.',
  mail_not_set_up: 'The email service is not set up yet. Tell the owner.',
  mail_failed: 'The email service refused this message. Nothing was sent. It is noted in the log.',
  staff_email_check: 'That email address does not look right.',
};
export function explain(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  for (const k of Object.keys(MESSAGES)) if (msg.includes(k)) return MESSAGES[k];
  if (/failed to fetch|network/i.test(msg)) return 'No connection to the server. Check your internet and try again.';
  return msg;
}

// Sensitive actions (money, prices, settings, team access) need an authenticator code typed in the last few minutes.
// When the server asks for one, the site shows a small code box (set by the App), then repeats the action once.
let askForCode: (() => Promise<boolean>) | null = null;
export function onCodeNeeded(fn: (() => Promise<boolean>) | null) { askForCode = fn; }
const needsCode = (e: unknown) => /fresh_code_needed/.test((e as { message?: string })?.message ?? '');
async function withCode<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); }
  catch (e) {
    if (!needsCode(e) || !askForCode || !(await askForCode())) throw e;
    return run();
  }
}

export function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  return withCode(async () => {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw error;
    return data as T;
  });
}

// Money actions that talk to Stripe go through the same server function the app uses (it re-checks the permission).
function serverFn<T>(name: string, body: Record<string, unknown>): Promise<T> {
  return withCode(async () => {
    const { data } = await supabase.auth.getSession();
    const r = await fetch(SUPABASE_URL + '/functions/v1/' + name, { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + (data.session?.access_token ?? '') },
      body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || 'Server error ' + r.status);
    return j as T;
  });
}
export const payouts = <T,>(action: string, extra: Record<string, unknown> = {}) => serverFn<T>('payouts', { action, ...extra });
// Emails to members go through the server (it looks up the address, checks the role and keeps a record).
export const teamEmail = (body: Record<string, unknown>) => serverFn<{ ok: true; status: 'sent' | 'sample' | 'test' }>('team-email', body);
