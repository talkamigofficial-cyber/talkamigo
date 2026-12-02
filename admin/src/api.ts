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
  staff_email_check: 'That email address does not look right.',
};
export function explain(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  for (const k of Object.keys(MESSAGES)) if (msg.includes(k)) return MESSAGES[k];
  if (/failed to fetch|network/i.test(msg)) return 'No connection to the server. Check your internet and try again.';
  return msg;
}

export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
