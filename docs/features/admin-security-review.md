# Admin website: security review (2 Dec 2026)

What was checked, what was changed, and what is still open. Written for the founder; the technical places are named at the end.

## What protects the admin website now

| Asked for | State | How it was tested |
|---|---|---|
| Search engines can't index it | `robots.txt` says "nothing", every page carries "noindex, nofollow, noarchive", and nothing links to it. **Limit:** Expo Hosting ignores our header file, so the stronger `X-Robots-Tag` header is not sent (see "Still open"). | Read from the live address. |
| Only authorised staff can sign in | Only emails on the Team list get anything. Anyone else who signs in sees "Not authorised" and the server answers nothing. Removing or switching off a person works at once. | Every admin function called as a visitor, as a normal app user, and as switched-off staff: all refused. |
| Two-step sign-in is compulsory | **On for everyone.** First sign-in: email code, then the site makes you set up an authenticator app before anything else. It can't be turned off in the site; only an owner can change the rule. With only the email code, nobody can add or remove an authenticator. | Real browser, real codes (`live4`), plus every admin function called by an owner who has only typed the email code: all refused. |
| Pages and backend APIs reject unauthorised access | The pages are an empty shell: all data comes from server functions that check the person, the role and the second step every time. Tables can't be read or written directly. | 330+ automatic checks (`admin_security_test.py`). |
| Staff can't exceed their role | Each function checks its own permission on the server. | Every role tried against every function it should not have: all refused. Direct table writes (settings, team list, roles, money ledger, cash-outs, audit log) refused for every role, owner included. |
| Extra verification for money | Approving, retrying or declining a cash-out, changing prices or settings, changing someone's plan or teacher status, and changing the team now need an **authenticator code typed in the last 10 minutes**. The site shows "Confirm it's you" and carries on after the code. | Real browser (`live2`): with an hour-old code the server refuses and nothing changes; after a fresh code the change goes through. |
| Sign-in attempts are rate-limited | After about 30 wrong codes from one internet address, the sign-in service answers "too many requests" for 5 minutes. A code lives 10 minutes; a new code can be asked once a minute per email. | 45 wrong codes in a row: refused with "too many requests" from the 30th. |
| Preview and deployment addresses equally protected | Every address serves the same empty shell and talks to the same server, so the same rules apply. The leftover experiment address was deleted. | By design (no data or secrets in the shell); bundle scanned. |
| No secrets exposed | The site's files contain only the public key that the phone app also carries. No secret keys in the files or in the Git history. | Scan of the built site and of the Git history. |
| Real payments | **Not activated.** Test mode is still on. | Checked in the test. |

## What was fixed during the review

1. Two-step sign-in made compulsory (`admin_two_step_required = true`), and the rule itself can only be changed by an owner.
2. Fresh authenticator code for sensitive actions (`admin_recheck_seconds = 600`).
3. The overview numbers (how many accounts, teachers, team members) could be read by staff who had typed only the email code. Now the second step is needed for these too. Found by the new test.
4. The audit log could be read by anyone on the team; now it needs the audit permission and the second step.
5. Old database rights nobody needs were removed (visitors could, on paper, call internal trigger functions; app users held "empty the table" rights that the API never exposed).
6. An email is now sent to the person whenever an authenticator is added to or removed from their account.
7. The experiment deployment left over from the hosting test was deleted.

## Still open (honest list)

1. **No gate before the sign-in page on Expo Hosting.** Expo serves the site's files before any of our code runs, and ignores our header file, so we cannot put a password or an "only these people" wall in front of the page, nor send security headers (`X-Robots-Tag`, `X-Frame-Options`, `Content-Security-Policy` as a header). What visitors can reach is only the empty sign-in shell. Options are in `docs/DECISIONS.md`.
2. **Framing protection is done in the page, not by a header** (same cause). The page refuses to run inside another site's frame, which covers the usual attack, but a header is the stronger form.
3. **The first set-up of the authenticator relies on the email inbox.** A person who can read a staff member's email before that staff member's first sign-in could set up their own authenticator. Mitigation: the person gets an email when an authenticator is added, and Team & roles shows who has it on. Staff should sign in and set it up the day they are added.
4. **The sign-in limit is per internet address, not per account.** There is no "lock the account after N wrong codes" (the sign-in service offers that only on a higher plan). With a 6-digit code that lives 10 minutes plus the authenticator code, guessing is not realistic, but it is not a hard lock.
5. **Sign-ups are open on the sign-in service** because the phone app uses the same service. A stranger can ask for an email code and get a session, but that session is refused by every admin function.
6. **Session length:** the site signs out after 30 minutes without activity and when the browser closes. The sign-in service itself has no forced maximum session length on the current plan.
7. **Old deployment addresses** (`talkamigo-admin--<id>.expo.app`) keep serving older copies of the shell. They are harmless (same server rules) but can be deleted to keep things tidy.
8. `is_team(uuid)` lets a signed-in app user ask whether a given account id is on the team (yes/no only). Low risk; ids are not guessable. To tighten later.
9. This is one backend ("dev"). Before real users and real money: a separate production backend with its own keys, as the brief says.

## Where things are
- Rules: `supabase/migrations/20261202000020_admin_security_hardening.sql`, `supabase/functions/payouts/index.ts`.
- Site: `admin/src/api.ts` (asks for the code and repeats the action), `admin/src/pages/Security.tsx` (`CodePrompt`).
- Tests: `supabase/tests/admin_security_test.py`, `admin/tests/live4.mjs` (two-step), `admin/tests/live2.mjs` (fresh code for money), `admin/tests/twostep.mjs` (shared helper).

## Admin check (rule 11)
- Who manages it: owners only (`staff.manage`) for the two security settings; everyone manages their own authenticator.
- Changeable without an update: `admin_two_step_required`, `admin_recheck_seconds` (60 to 3600 seconds) in App settings → Team security.
- Audit log: setting changes, team changes, two-step resets, every money decision (already logged).
- Day-to-day: lost phone → an owner resets two-step in Team & roles; the person sets it up again at next sign-in.
