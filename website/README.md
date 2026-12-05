# TalkAmigo public website

The site people find on Google: what the app is, features, languages, safety, memberships, questions, contact and the waiting list.
A separate project in this folder (Astro, static pages). It reads the **same Supabase backend** as the app and the admin website.

```bash
cd website
npm install
npm run dev        # http://localhost:4321
npm run build      # production files in dist/
npm run check      # browser test of the built site (serve dist on :4321 first, e.g. python3 -m http.server 4321 -d dist)
```

## Status: private preview
- Every page carries `noindex`, `robots.txt` blocks everything and the footer says "Preview". This switches off only when the
  site is built with `PUBLIC_SITE_LIVE=true` (and `PUBLIC_SITE_URL=https://the-real-domain`), after the founder approves.
- Preview deployments go to Expo Hosting, project `talkamigo-website` (owner `talkamigo2030`, separate from the admin):
  `npm run build && npx eas-cli deploy --export-dir dist` gives a hard-to-guess address. Never add `--prod` before the founder approves.

## How it is put together
| Where | What |
|---|---|
| `src/i18n/<code>.ts` | All text, one file per language (en, fr, es, pt, de, it, ja, ar); `index.ts` lists them. `ar` is right to left (set in `layouts/Base.astro`; use logical CSS such as `margin-inline-start`, never left/right). None of the translations has been checked by a native speaker yet: that is a launch task. |
| `src/pages/[...lang]/` | One file per page; each is built for every language (`/`, `/fr/`, `/es/`). |
| `src/layouts/Base.astro` | Head (SEO, language links), top bar, menu, footer, page-to-page transitions. |
| `src/styles/site.css` | The design: the app's colours, light and dark, motion (off with Reduce Motion). |
| `src/scripts/site.ts` | Menu, scroll effects, waiting-list and contact forms, and reading what the team published in the admin website. |
| `public/screens/<lang>/` | Real app screens captured from the prototype in each language. Buttons AND example content (messages, bios, titles) are in that language. Re-make them with `tools/capture-screens.cjs`; for a new site language add `tools/screens/<code>.json` (see `tools/screens/_template.md`) and a line in `WHO` in that script, then `tools/share-image.cjs <code>` for its share picture. |
| `public/photos/` | CC0 stock photos (see `public/photos/CREDITS.md`). The people are models, and the site says so. |

## What the admin website controls (no code change, no redeploy)
- **Site settings:** maintenance mode + message, contact email.
- **Banner** (type "Banner"): a strip at the top of every page.
- **Legal texts** (type "Legal text", address `terms`, `privacy`, `guidelines`, `cookies`): replace the built-in placeholder.
- **Questions:** a page with address `faq` and a "Questions and answers" block replaces the built-in list.
- **Pages** with address `home`, `features`, `languages`, `community`, `plans`, `safety`, `teachers`, `about`, `contact`:
  a "Big heading" block changes the heading and intro; other blocks are added to the page.
- **Memberships:** names, taglines and benefits come from the shared `plans` list (Admin → Plans, gifts & coins). Prices show only while "Show membership prices" is on in Site settings.
- **Waiting list**, **Teacher interest**, **Enquiries** and **Visitors** (page-view totals, no cookies) are in Admin → Website.
- **Launch build:** `PUBLIC_SITE_LIVE=true PUBLIC_SITE_URL=https://the-domain npm run build` removes `noindex`, opens `robots.txt`, names the sitemap and drops the noindex header line.

Text from the backend is always inserted as plain text. The site ships no secret key: only the public URL and publishable key.
