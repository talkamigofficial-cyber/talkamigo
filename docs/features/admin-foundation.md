# Admin website: foundation (2 Dec 2026)

## What exists
- **`admin/`**: a separate private website (Vite + React, static files). Pages: Overview, Users (search, read-only), App settings
  (`app_config`, edit with a before → after confirmation), Team & roles, Audit log.
- **Server (migration 0015)**
  - `staff`: who may enter, by email; linked to the person's account at their first sign-in (confirmed email only).
  - `admin_roles`: owner, admin, finance, moderator, support, editor, translator, analyst, each a list of permissions
    (`money.approve`, `website.publish`, …). Permissions for sections not built yet are already there, so later pages slot in.
  - `has_perm()` / `need_perm()`: the single check. `is_team()` now also counts active staff.
  - Functions the site calls: `admin_me`, `admin_signed_in`, `admin_overview`, `admin_users`, `admin_config_set`,
    `admin_staff_list`, `admin_staff_save`, `admin_roles_list`, `admin_audit`.
  - `profiles.role` follows the staff list automatically (team / admin / user), so existing team-only actions (cash-out approve) keep working.
- **Audit log**: sign-ins, team added / changed / linked, every settings change with who did it (plus what migration 0014 already logged).

## Rules enforced by the server
- Not on the list, switched off, or email not confirmed → no data at all.
- Nobody can change their own access. Only an owner gives or removes the owner role. One active owner must remain.
- Only existing settings can be changed, and only with `config.write`.
- The `staff` and `admin_roles` tables can't be read or written directly by anyone signed in; only through the functions.
- Team emails never receive "finish your sign-up" reminders.

## The first owner (once per environment)
Added by hand in the database, so no email address is stored in Git:
`insert into staff (email, role_key) values ('<owner email>', 'owner');` Everyone else is added from Team & roles.

## Tests
- `supabase/tests/admin_test.py`: 41 checks as owner / finance / outsider / unconfirmed.
- `admin/tests/e2e.mjs`: 25 checks in Chromium against the dev database (the email-code step is simulated).
- Not tested here: the real email code arriving, and the live site on its hosting address (after deployment).

## Admin check (rule 11)
- Permissions: `staff.manage` (owner), `config.read` / `config.write`, `users.read`, `audit.read`.
- Remote config: none new. Analytics: none. Moderation: none.
- Security: above. Audit: above.
- Operations: add / remove team members; change settings.

## Not yet
- Hosting and a link (needs the founder's approval), staging / production backends.
- Two-step sign-in (authenticator app) for the team: recommended before real money.
- Money page, user actions (suspend, edit), teacher applications, moderation, website content, analytics: next slices (`docs/ADMIN.md`).
