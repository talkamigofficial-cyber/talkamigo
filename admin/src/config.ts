// Which TalkAmigo backend this admin site talks to. Both values are PUBLIC (the same ones the phone app ships with):
// all protection is on the server, which checks the signed-in person's staff role on every request.
// Staging / production: set VITE_SUPABASE_URL and VITE_SUPABASE_KEY in the hosting settings (never a secret key).
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://geocnrdnmcvadmbfnuyn.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER';
export const ENV_NAME: string = import.meta.env.VITE_ENV_NAME ?? 'dev';
export const IDLE_MINUTES = 30; // signed out after this long without touching the page
