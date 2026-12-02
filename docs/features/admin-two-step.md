# Admin website: two-step sign-in (2 Dec 2026)

- **My security** page: set up with an authenticator app (QR code or key), turn off, see the session rules.
- After set-up, every sign-in asks for the email code, then the app code. Until the app code is given, the server gives no admin data and takes no admin action.
- **Team & roles** shows who has it on; an owner can reset it for someone who lost their phone.
- **Compulsory for everyone since the security review (2 Dec 2026):** first sign-in forces the set-up, it can't be turned off in the site, and only an owner can change the rule. Sensitive actions ask for a fresh code. See `admin-security-review.md`.
- If the network address changes while the code is checked, the site retries by itself before showing an error.

Rules: `supabase/migrations/20261202000019_admin_two_step.sql`, `supabase/functions/payouts/index.ts`. Screens: `admin/src/pages/Security.tsx`. Test: `admin/tests/live4.mjs` (14 checks, real codes, real backend).
