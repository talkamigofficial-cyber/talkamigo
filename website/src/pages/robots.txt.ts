// While the site is a private preview, search engines are told to stay away. Built with PUBLIC_SITE_LIVE=true, it opens up and points at the sitemap.
import type { APIRoute } from 'astro';
import { LIVE } from '../config';
export const GET: APIRoute = ({ site }) => new Response(
  LIVE ? `User-agent: *\nAllow: /\nDisallow: /unsubscribe/\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n` : '# Preview: the site is not public yet.\nUser-agent: *\nDisallow: /\n',
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
