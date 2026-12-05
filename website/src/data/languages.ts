// The languages people can learn in TalkAmigo: the same 50 as the app's list (src/data/generated/lists.json → "languages").
// Names are written in the page's language by the browser/Node language data, so nothing is translated by hand here.
// Codes are what the waiting list stores (2–3 lowercase letters).
const POPULAR = ['fr', 'es', 'en', 'ja', 'ko', 'zh', 'de', 'pt', 'it', 'ar'];
const REST = ['yue', 'ru', 'tr', 'hi', 'ur', 'bn', 'pa', 'ta', 'nl', 'pl', 'sv', 'no', 'da', 'fi', 'el', 'he', 'fa', 'uk', 'ro', 'cs', 'hu', 'ca', 'vi', 'th', 'id', 'ms', 'fil',
  'sw', 'yo', 'ig', 'ha', 'am', 'so', 'zu', 'af', 'sq', 'sr', 'hr', 'bg', 'ht'];
// "Chinese" alone is unclear next to Cantonese, so Mandarin is spelled out like in the app.
const MANDARIN: Record<string, string> = { en: 'Chinese (Mandarin)', fr: 'Chinois (mandarin)', es: 'Chino (mandarín)',
  de: 'Chinesisch (Mandarin)', it: 'Cinese (mandarino)', pt: 'Chinês (mandarim)', ja: '中国語（普通話）', ar: 'الصينية (الماندرين)' };
// A greeting and "how are you?" in each language offered as a chip in the hero. These are in the language itself, never translated.
const GREET: Record<string, [string, string]> = {
  fr: ['Bonjour !', 'Ça va ?'], es: ['¡Hola!', '¿Qué tal?'], en: ['Hello!', 'How are you?'], ja: ['こんにちは', '元気？'], ko: ['안녕하세요', '잘 지내요?'],
  zh: ['你好', '你好吗？'], de: ['Hallo!', "Wie geht's?"], pt: ['Olá!', 'Tudo bem?'], it: ['Ciao!', 'Come stai?'], ar: ['مرحبا', 'كيف حالك؟'],
};

function namer(lang: string) {
  const d = new Intl.DisplayNames([lang], { type: 'language' });
  return (code: string) => { const n = code === 'zh' ? (MANDARIN[lang] ?? MANDARIN.en) : (d.of(code) ?? code); return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1); };
}
/** Every language, popular ones first, the rest in A–Z order for this page language: [code, name] */
export function learnable(lang: string): { popular: [string, string][]; rest: [string, string][] } {
  const name = namer(lang);
  return { popular: POPULAR.map((c) => [c, name(c)]), rest: REST.map((c) => [c, name(c)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], lang)) };
}
/** The chips in the hero: popular languages other than the one the page is written in: [code, name, greeting, how-are-you] */
export function chips(lang: string, n = 6): [string, string, string, string][] {
  const name = namer(lang);
  return POPULAR.filter((c) => c !== lang).slice(0, n).map((c) => [c, name(c), ...GREET[c]]);
}
/** "Hello!" in the language the page is written in (the speech bubble next to the hero photos). */
export const hello = (lang: string): string => (GREET[lang] ?? GREET.en)[0];
export const LEARNABLE_COUNT = POPULAR.length + REST.length;
