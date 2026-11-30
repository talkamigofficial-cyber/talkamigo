# Ideas for later

New ideas mentioned during a slice go here, not into the current work, unless the founder says "do it now".

- (none yet)

## Admin website: Money page (founder, 30 Nov 2026, for roadmap step 8)
Stripe's Connected accounts list shows €0.00 for teachers (it only counts card payments, in euros), so the team needs its own view:
- Every teacher: name, @username, country, money owed (not sent yet), money sent, money sitting in their Stripe account (their currency, live), next bank payment, payday, and whether Stripe needs details from them.
- Totals at the top: today's sales, TalkAmigo's share, total owed to teachers, TalkAmigo's Stripe balance, and a warning when the balance is too low to pay everyone.
- Failed or stuck payouts ("sending") with a Retry button (server action `retry` already exists), and Diamond cash-outs waiting for approval (`approve`).
- Data sources already on the server: `teacher_earnings`, `teacher_payouts`, `lesson_purchases`, `cash_outs`, and the payouts function (`fullStatus` per account).
