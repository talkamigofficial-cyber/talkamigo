import en, { type Dict } from './en';
import fr from './fr';
import es from './es';
import de from './de';
import it from './it';
import pt from './pt';
import ja from './ja';
import ar from './ar';

// Languages the site is written in. Founder's decision of 5 Dec 2026: all eight app languages, in the app's order.
// None has been checked by a native speaker yet: that check is on the launch list (docs/features/public-website.md).
export const LOCALES = ['en', 'fr', 'es', 'pt', 'de', 'it', 'ja', 'ar'] as const;
export type Lang = (typeof LOCALES)[number];
const ALL: Record<Lang, Dict> = { en, fr, es, pt, de, it, ja, ar };

export const dict = (lang?: string): Dict => ALL[(lang as Lang) || 'en'] ?? en;
export const langOf = (param?: string): Lang => (LOCALES.includes(param as Lang) ? (param as Lang) : 'en');
/** Address of a page in a language: href('fr', 'safety') → /fr/safety/ */
export const href = (lang: string, path = ''): string => '/' + (lang === 'en' ? '' : lang + '/') + (path ? path.replace(/^\/|\/$/g, '') + '/' : '');
/** For getStaticPaths in src/pages/[...lang]/ */
export const langPaths = () => LOCALES.map((l) => ({ params: { lang: l === 'en' ? undefined : l } }));
export type { Dict };
