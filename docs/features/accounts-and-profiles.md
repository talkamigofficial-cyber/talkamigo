# Accounts and profiles (server) — roadmap step 2, part 1 (29 Nov 2026)

## What exists on the server (Supabase, talkamigo-dev)
| Table | What it holds | Who can see / change |
|---|---|---|
| `profiles` | name, @username, country, city (+ show city), bio, photo, intro video, gender, show age / online, plan, teacher, role | Everyone signed in can read. Only the owner can edit, and never plan, teacher, role, username or id. |
| `profile_private` | birthday | Only the owner can read. Nobody can change it (support only). Others only get the age, and only if the owner shows it. |
| `user_languages` | native languages (1–3) and learning languages (with level A1–C2) | Everyone signed in can read. Changed only all at once through `set_languages`. |
| `app_config` | rules: minimum age 18, username change every 30 days, language limits (3 learning, 5 with Plus/Infinity), reserved usernames | Everyone can read; only the team changes it. |

## Server functions the app calls
- `complete_signup(username, display_name, birthdate, country, city, show_city)` — creates the profile. Refuses under 18, taken/reserved/badly-formed usernames, contact details in the name, and a second sign-up.
- `username_available(name)` / `username_problem(name)` — live check while typing ("✓ available", "taken", "reserved"…).
- `change_username(name)` — at most once every 30 days.
- `set_languages(native[], learning[{code,level}])` — all languages at once; a language can't be both; limits depend on the plan.
- `profile_age(user)` — the age to show, or nothing if hidden.

## Sign-in
- Email code sign-in is switched on (6-digit code, valid 10 minutes). Apple and Google need the Apple Developer account; phone SMS needs an SMS provider (paid, to be chosen with the founder).
- On the free plan the email wording can't be changed and only ~2 emails an hour can be sent; a custom email sender (SMTP) removes both limits.

## Definition of done (this part)
- 30/30 security tests pass (`supabase/tests/accounts_rls_test.py`).
- Supabase's security check: no table or function open to people who aren't signed in.
- Not yet connected to the app on the iPhone (next part).

## In the app (29 Nov 2026)
- Welcome → Create account / Log in → **Continue with email** (first button) → email → 6-digit code (from Supabase through Brevo, "Not there? Check your spam folder", resend after 60 s).
- New account: the usual sign-up steps. While typing a username the server is asked too (taken or reserved anywhere = taken). After the country step the profile is created on the server (`complete_signup`); after the learning step the languages are saved (`set_languages`). If the server refuses (username just taken, under 18…), the app says why and goes back to that step.
- Existing account (e.g. a new phone): after the code, the profile and languages are loaded from the server and you go straight in.
- Log out ends the session on the server too.
- Still on the phone only (moves to the server in the next parts): photo, bio edits, interests, follows, chats, coins… Google, Apple and phone sign-in are unchanged until they're connected.
- Tested with a simulated server (sign-up, wrong code, taken username, log-in on a new phone, log-out) + 1,320 random taps; the real email is tested by the founder on the iPhone.
