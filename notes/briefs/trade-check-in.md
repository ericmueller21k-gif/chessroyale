# A quick email check after 18 items in a week (trades and gifts)

Eric, Dec 25, asked about a weekly limit on what one player receives: "I think it should be limited. ... after a certain amount ... we send an email that
says, like, hey, can you just verify this, and then you can continue to trade."

**Start only after sign-up (#1762) is on main** (it changes the emailed codes and what a confirmed email is). Full lane: stored data and trades.

1. **The rule.** `TRADES.checkEvery: 18` and `TRADES.checkDays: 7`: an account that has received 18 copies in trades and gifts in the last 7 days (a
   gift counts, a reversed trade doesn't) confirms by email before it receives more. Confirming lets it receive 18 more; the count starts again from then.
   Giving is never stopped. A trade that would take it past 18 needs the check first. One account's own count: nothing about its friends.
2. **What they see.** In the trade window, in the place of the line under the sides: "You've received 18 items this week. We'll email you a code to keep
   trading." and "Email me a code" (greyed when it doesn't apply), then the code's field, as the sign-in code's looks and works. Nothing in the window
   grows or shifts (docs/rules/eric.md). The friend sees "Not ready" and nothing more. A mockup at every key size for Eric before it merges.
3. **The email.** Same sender and code machinery as sign-in's, its own purpose (a code asked for one thing never works for the other), its own words:
   "Is this you trading?", how many items came this week, the code, and what to do if it isn't you (don't enter it, change your password, write to support).
   The send limits are sign-in's.
4. **Checked** at the offer, at each confirmation and in the move's own batch, as the other holds are.
5. **For us:** each check passed is kept with its time and count, and the Payments tab lists the accounts that needed two or more in 30 days, with links to
   their trades. A list only: it never stops anyone.
6. Terms, Handbook (Trades) and privacy (the check's record, how long it's kept) say it in one short line each. `docs/areas/shop.md`, a decision note.

7. The "Confirm your email" card (`signin.confirm.why`) says a confirmed email lets you play ranked 1 v 1. Once `TRADES.enabled` is on it says trades too.

An independent review follows. Never write in the repo why someone would want past the check: message the director.
