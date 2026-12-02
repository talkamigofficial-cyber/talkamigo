// Which backend the website reads from. Same public values the phone app and the admin website ship; no secret key lives here.
export const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL || 'https://geocnrdnmcvadmbfnuyn.supabase.co';
export const SUPABASE_KEY = import.meta.env.PUBLIC_SUPABASE_KEY || 'sb_publishable_qnkm3AGjW5M2vxCtVjWoyw_RpPPHtER';
// The site stays hidden from search engines until this is switched on at build time (PUBLIC_SITE_LIVE=true).
export const LIVE = import.meta.env.PUBLIC_SITE_LIVE === 'true';
// The contact email shown on the site is not written here: it comes from Admin → Website → Site settings ("contact_email").
