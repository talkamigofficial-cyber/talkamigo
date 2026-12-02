import en, { type Dict } from './en';
import fr from './fr';
import es from './es';

// Languages that are published. Add one here only after a native speaker has checked its file.
export const LOCALES = ['en', 'fr', 'es'] as const;
export type Lang = (typeof LOCALES)[number];
const ALL: Record<Lang, Dict> = { en, fr, es };

export const dict = (lang?: string): Dict => ALL[(lang as Lang) || 'en'] ?? en;
export const langOf = (param?: string): Lang => (LOCALES.includes(param as Lang) ? (param as Lang) : 'en');
/** Address of a page in a language: href('fr', 'safety') → /fr/safety/ */
export const href = (lang: string, path = ''): string => '/' + (lang === 'en' ? '' : lang + '/') + (path ? path.replace(/^\/|\/$/g, '') + '/' : '');
/** For getStaticPaths in src/pages/[...lang]/ */
export const langPaths = () => LOCALES.map((l) => ({ params: { lang: l === 'en' ? undefined : l } }));
export type { Dict };
