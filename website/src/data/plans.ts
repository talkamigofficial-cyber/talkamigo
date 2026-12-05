// Memberships come from the shared `plans` list in the backend (edited in the admin website).
// They are read when the site is built and again in the visitor's browser; plans.json is only the fallback if the backend can't be reached.
// Prices are shown only while "Show prices on the website" is on in Admin → Website → Site settings.
import fallback from './plans.json';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import type { Product } from './price';
export type Plan = { key: string; name: string; tagline: string | null; benefits: string[]; products?: Product[] };
type Site = { plans: Plan[]; showPrices: boolean };
let cache: Site | null = null;
export async function getSite(): Promise<Site> {
  if (cache) return cache;
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/site_public', { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_kind: 'none' }), signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    if (Array.isArray(j?.plans) && j.plans.length) return (cache = { showPrices: j.settings?.show_prices === true,
      plans: j.plans.map((p: Plan) => ({ key: p.key, name: p.name, tagline: p.tagline, benefits: p.benefits ?? [], products: p.products ?? [] })) });
  } catch { /* offline build: use the fallback */ }
  return (cache = { plans: fallback as Plan[], showPrices: false });
}
export const getPlans = async () => (await getSite()).plans;
