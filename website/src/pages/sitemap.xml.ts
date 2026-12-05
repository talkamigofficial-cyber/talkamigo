// The list of pages for search engines, with each page's other languages. Link pages (/room/ …), unsubscribe and 404 are left out on purpose.
import type { APIRoute } from 'astro';
import { LOCALES, href } from '../i18n';
export const PAGES = ['', 'features', 'languages', 'community', 'plans', 'safety', 'teachers', 'about', 'help', 'contact', 'press', 'legal/terms', 'legal/privacy', 'legal/guidelines', 'legal/cookies'];
export const GET: APIRoute = ({ site }) => {
  const abs = (l: string, p: string) => new URL(href(l, p), site).href;
  const urls = PAGES.flatMap((p) => LOCALES.map((l) => `<url><loc>${abs(l, p)}</loc>${LOCALES.map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${abs(a, p)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${abs('en', p)}"/></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
