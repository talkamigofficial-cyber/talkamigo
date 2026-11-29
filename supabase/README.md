# Supabase (server side)

- Project for development: `talkamigo-dev` (region eu-west-2, London). Staging and production projects come later.
- `migrations/` — database changes, applied in order. Each file explains in plain English what it does.
- `tests/accounts_rls_test.py` — checks the security rules by acting as different test users (run: `python3 supabase/tests/accounts_rls_test.py`).
  It uses the Supabase Management API through Claude's secure connection; it creates 3 test users and deletes them at the end.
- Never put secret keys in this folder or in Git. The app only ever gets the public "publishable" key.
