# The app follows the admin website (4 Dec 2026)

**What it does.** The phone app no longer relies on the gifts, coin packs and prices written inside it. Each time it opens
(and each time it comes back to the front) it reads the lists the team edits in the admin website and uses those.
The last answer is kept on the phone, so with no connection the app opens with the latest known values.
Reports made in the app now reach the team (admin → Reports), and the status a member sees in
Settings → Privacy & safety → Account status is the team's real decision.

**What the app now follows**

| In the admin website | In the app |
|---|---|
| Plans, gifts & coins → Gifts (name, emoji, coins, category, on/off, start and end dates) | Gift sheet everywhere; a gift switched off disappears, a new one appears, empty category tabs hide |
| Plans, gifts & coins → Coin packs (coins, price, on/off) | Wallet and Shop packs, the one-tap top-up; the "+N%" bonus tag is worked out from the packs themselves (rounded down) |
| Plans, gifts & coins → Plans (weekly, monthly, yearly Plus; Infinity) | Every price on the Plans page, the payment sheet, renewal wording and Settings |
| App settings → boost prices (coins) | Boost sheet and boost cards |
| App settings → daily gift limit, "ask to confirm from", "Face ID from" | Gift sheet and sending |
| App settings → share of a gift that becomes Diamonds | Diamonds shown and the "That's N% of the gift's coins" line, in 8 languages |
| App settings → lesson price | Lessons a teacher opens or plans |
| App settings → cash-out amounts (EUR, GBP, CHF) | Wallet cash-out amounts |

**Not followed yet** (their wording is fixed in the beta's 8 languages; changing only the number would show a wrong sentence):
room time per day, seats on stage, boost lengths, plan names and benefit lists, switching a whole plan off.
The server already enforces what matters for money and safety; these are display values in the app.

**Reports.** The 9 reasons map to the server's reasons (harassment, nudity, hate, violence, spam, scam, underage, danger, other);
"danger" and "under 18" are top priority. A reported chat message goes with the 10 messages before it (as the report sheet says).
With no connection the report waits on the phone and is sent when the connection is back. For signed-in members there is no
automatic "we took action" any more: it stays "Under review" until the team decides, then shows "Action taken" or "Reviewed".
People in the app who are not real accounts yet are marked `not_a_real_account` in the report so the team is never misled.

**Security.** The app only reads rows the server lets everyone read (active gifts, packs, plans, and settings). Prices shown are
display values; real purchases will be checked by the server and the stores. Text from the lists is stripped of HTML characters
before it is shown. Reports go through `report_create` (signed-in only, 20 an hour, no reporting yourself).

**Admin check (rule 11).** Managed by: catalogue editors and config editors (existing roles). No app update needed for any of the
above. Audit: every change to these lists and settings is already written to the audit log. Moderation: Reports page.

**Where.** `scripts/build-web.mjs` (section "Admin connection") → `src/web/page.ts`. Tests: `tests/app/catalogue.mjs` (15 checks),
`tests/app/reports.mjs` (10 checks).

**Definition of done.** Light and dark unchanged (same screens) · works offline (last known values; reports wait) ·
server enforces permissions · tests pass · published to the `preview` channel on 4 Dec 2026 after the founder's yes.
