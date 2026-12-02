# TalkAmigo Admin (private website for the team)

A separate web app in this folder. It talks to the **same Supabase backend** as the phone app; it has its own build and deploy.

```bash
cd admin
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production files in dist/
npm test           # browser test against the dev database (needs the build first)
```

## How it stays secure
- **No secret key anywhere in this folder or in the browser.** It ships only the public URL + publishable key (same as the phone app).
- People sign in with a 6-digit email code (Supabase Auth). The server function `admin_me()` says whether that email is on the
  `staff` list; if not, the site shows "Not authorised" and asks for nothing else.
- Every page's data comes from a server function that checks the person's permission itself (`has_perm('…')`), so hiding a menu
  item is never the protection.
- The session lives in the browser tab only (gone when the browser closes) and ends after 30 minutes without activity.
- `public/_headers` sets no-index, no-framing and a strict content policy (Cloudflare Pages / Netlify format).

## Folders
| File | What |
|---|---|
| `src/config.ts` | Which backend (dev by default; `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_ENV_NAME` for staging / production) |
| `src/api.ts` | The Supabase client, `rpc()`, `can(me, permission)`, plain-English error messages |
| `src/App.tsx` | Sign-in gate, menu, list of pages (`PAGES`: path, label, permission needed) |
| `src/pages/` | One file per section |
| `tests/e2e.mjs` | Browser test: outsider, owner, finance role, removed access, phone width, dark mode |

## Adding a section
1. Server first (a migration): tables with row-level security, `admin_…` functions that start with `perform need_perm('x.y')`,
   audit triggers. Add the permission to the roles that should have it (`admin_roles`). Add tests in `supabase/tests/`.
2. A page in `src/pages/`, one line in `PAGES` with its permission.
3. Its row in `docs/ADMIN.md`.
