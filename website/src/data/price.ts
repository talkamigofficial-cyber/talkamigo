// Shows a reference price from the shared `plans` list (amount in the smallest unit, e.g. 999 = 9.99) the way the visitor's language writes money.
export type Product = { id: string; period: string; currency: string; ref_price_minor: number };
export function money(lang: string, minor: number, currency: string): string | null {
  if (!/^[a-z]{3}$/i.test(currency ?? '') || !Number.isFinite(minor) || minor <= 0) return null;
  try { return new Intl.NumberFormat(lang, { style: 'currency', currency: currency.toUpperCase() }).format(minor / 100); } catch { return null; }
}
/** [amount, label] pairs for one membership, e.g. ["€9.99", "/ month"] */
export function priceLines(lang: string, products: Product[] | undefined, per: Record<string, string>): [string, string][] {
  return (products ?? []).flatMap((p) => { const m = money(lang, p.ref_price_minor, p.currency), label = per[p.period]; return m && label ? [[m, p.period === 'once' ? '· ' + label : '/ ' + label] as [string, string]] : []; });
}
