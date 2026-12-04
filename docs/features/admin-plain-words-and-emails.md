# Admin: plain words everywhere + emails to members (2 Dec 2026)

Founder: "I don't need to see what you've coded… make it as simple as you can for someone that doesn't know the application", and emails to members must be pre-written and look like TalkAmigo (red).

## Plain words
- **App settings** (`admin/src/pages/Settings.tsx`): no code names or raw data. Each setting has a name, one line of help and the right editor: On/Off, a number with its unit (years, days, %, coins, hours, minutes, money), tags for word lists, country names for country lists, one box per plan, small tables for boost prices and cash-out amounts. Grouped cards with an icon, a search box and jump chips. Mistakes are explained in words ("This can't be higher than 31"). The confirmation shows "From … To …" as sentences. Saving still goes through `admin_config_set` (permission, fresh authenticator code, audit log). A setting the page doesn't know yet appears under "Other" with a basic editor.
- **Audit log, member history, roles, reports** (`admin/src/words.tsx`): action codes become sentences ("Changed an app setting"), values become words ("Status: Being sent → Cancelled"), permissions become what the role can do, report evidence becomes a short list.
- When a new setting, audit action or permission is added on the server, add its words to `Settings.tsx` (ABOUT) or `words.tsx`. Unknown ones still show as ordinary words, never as code.

## Emails to members
- **Where:** Users → a person → **Send an email**; Website → Enquiries → **Reply** (a sent reply marks the message answered).
- **How it works:** pick what it is about (ready-written messages from the `admin_email_templates` table), adjust the subject and message, see the real look next to it, send. Parts in [square brackets] must be replaced first (highlighted; the server refuses them too). "Send me a sample" sends it to the team inbox instead.
- **Look:** white card, red band at the top with the name on a white plate ("Talk" + red "Amigo"), red button, "Speak. Connect. Belong." footer with the anti-scam line. Built on the server (`supabase/functions/team-email`); the preview in `admin/src/email.tsx` mirrors it — change both together.
- **Sending:** server only, through Brevo (same account as sign-up reminders: `BREVO_API_KEY`, `SENDER_EMAIL`). The browser sends who and what, never an address; the server looks the address up. Gmail itself can't be used for this: a Gmail link can only pre-fill plain text, with no design and no record.
- **Rules (server):** signed in → role with `support.act`, `users.write` or `moderation.act` → second sign-in step → authenticator code typed in the last 10 minutes → at most `admin_emails_per_hour` (30, App settings → Team security) → subject 3–150, message 10–4,000 characters, no blanks. The button on an email comes from the template in the database, so a team member can't add their own link.
- **Record:** every email is in `admin_emails` (who, to whom, exact words, sent / not sent) and shows on the member's page under "Emails from the team"; the audit log gets `email.sent` / `email.failed` / `email.test`.
- **Test people:** addresses ending in `.invalid` are recorded but never handed to the mail service.

- **Writer layout (3 Dec, after the founder's phone recording):** header with a close button, scrolling middle, Send buttons always visible at the bottom. On phones it is a full-screen sheet with Write / Preview tabs. All pop-ups are attached to the page itself so they cover the whole screen (they used to sit inside the scrolling page and appeared half-way down on a phone).

## Emails that go out by themselves (3 Dec, founder: "mails must be sent when I tap one of these buttons")
- On a member's page, **Suspend account, Lift suspension, Change plan, Make a teacher / Remove teacher status** each send the member the matching email as soon as the action is saved. The confirmation box shows a ticked "Email them about this" line with the subject and the address; unticking it skips the email for that one action.
- The words are database rows marked `auto` in `admin_email_templates` (`auto_suspended`, `auto_unsuspended`, `auto_plan`, `auto_teacher_on`, `auto_teacher_off`); they don't show in the "What is it about?" list. `{length}`, `{reason}` and `{plan}` are filled in from what was chosen.
- Only the **suspension reason** is sent to the member (they must be told why, and can appeal by replying). Reasons typed for plan and teacher changes stay inside the team, in the audit log; the label under the box says which is which.
- The action is saved first. If the email then fails, the page says so and the team can send one by hand. Same server rules and record as every other email.

## Emails page (4 Dec, founder: "we have to be able to control everything")
- New **Emails** page in the menu (People). Three tabs:
  - **Sent**: every email that went out, newest first, with search (name, address, subject). Click a row to read it as the member saw it.
  - **Ready-written messages**: the messages the team starts from. Edit the name, hint, subject, message and the "Open TalkAmigo" button; switch one off; add new ones; remove ones the team added.
  - **Automatic emails**: the five emails sent by the account buttons. A red switch turns each one on or off; Edit changes the words, with a preview using example details. Switched off = that button no longer emails, and the page says so.
- Editing needs the settings permission (`config.write`: owner, admin) and a fresh authenticator code, and is written to the audit log (`email_text.saved`, `email_text.removed`). Other roles read only. The button on an email can only be "Open TalkAmigo" (no free links).
- Server: `admin_email_template_save`, `admin_email_template_remove`, `admin_email_templates_all`, `admin_emails_list` (migration `20261204000023_email_control.sql`).

## Plain words, second pass (4 Dec)
- Member page: country and language names instead of codes, ledger lines as sentences ("Received a gift"), dates instead of raw timestamps, no long reference numbers.
- Gifts, coin packs and plans: no code names; prices read "€9.99 a month".
- Charts use TalkAmigo's colours (red, near-black, coral); number tiles have soft red icon squares; Overview has a row of shortcuts.

## Not done yet
- The ready-written messages are in English only.
- Emails to many people at once (announcements) are not built on purpose: that needs unsubscribe handling and consent.
- Replies from members arrive in the sender inbox, not in the admin site.

## Tests
- `admin/tests/e2e.mjs` (34): settings show no code, plain-word validation, search, audit wording, email writer (ready-written text, preview, blanks, what the page sends).
- `admin/tests/live5.mjs` (22): real server function: permission, second step, fresh code, hourly limit, blanks, forged records, direct table writes, one real sample through Brevo.
- `supabase/tests/admin_security_test.py`: the two server-only email functions are refused for everyone signed in.

## Emails in English, French and Spanish (4 Dec 2026)

- **The email follows the member's app language.** The app saves its language on the account at sign-up; a French member gets
  the French words, a Spanish member the Spanish ones, everyone else English. Website enquiries follow the language of the page they wrote from.
- **Everything around the message is translated too:** greeting ("Bonjour Amira," / "Hola, Amira:"), sign-off, button and the
  safety footer. French always says "tu" (brand rule).
- **Writing to someone:** the email writer shows "Language of the email" (English · Français · Español), already set to the
  member's language. Changing it puts that language's ready-written words in the boxes.
- **Automatic emails** (suspend, lift, plan, teacher) go out in the member's language, including "pour 7 jours" / "durante 7 días".
  The reason typed by the team is sent as typed, so the pop-up says "write it in Français" when that applies.
- **Emails page:** each message shows EN · FR · ES tags (green = written). The editor has a language switch; each language is
  saved on its own, an empty version means "use English", and "Start from the English words" copies the English text in to translate.
- **Server:** `admin_email_templates.texts` (`{"fr": {subject, body}, "es": {…}}`), `admin_email_template_save(…, p_lang)`,
  `admin_email_start` returns the member's language, `admin_emails.lang` records it. Same permissions as before
  (config.write + a fresh authenticator code to edit; every save in the audit log with its language).
- **Tests:** `supabase/tests/email_languages_test.py` (21), language checks in `admin/tests/e2e.mjs` (52 in total).
- **Migration:** `20261204000024_email_languages.sql` (applied to dev; the site already live keeps working with it).
  Live since 4 Dec 2026 (founder's yes): sender `team-email` version 3 and the new screens. Live test: `admin/tests/live5.mjs` (26).
