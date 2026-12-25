# Trades: a check by emailed code after 18 items received in a week (Eric, Dec 25)

Branch `claude/trade-check-in`. Trading stays off for players. Admins, who can trade now, meet the check too.

**What a player sees**
- After 18 items received in trades and gifts in 7 days, a card in the trade window: "You've received 18 items this week. We'll email you a code to keep trading.", with Email me a code, the code's field and Confirm.
- A trade that would take them past 18: "This trade takes you to 21 items this week. We'll email you a code to keep trading."
- The right code lets them receive 18 more. A code already sent that still works opens the card ready for it, and typing again clears a refused code's line. Giving never needs one. The friend sees only "Not ready".
- The row of Cancel and Ready sits on the page's own color: no item shows through a greyed Ready or between the two. This was an older fault of the window.
- The email, "Is this you trading?": how many items came, the code, and what to do if it isn't them (to change the password only where the account has one).
- The Handbook's Trades and the terms say it once trading is open. The privacy policy says it now (its date is December 25). "Confirm your email" mentions trades once `TRADES.enabled` is on.

**How it works**
- The rule is core `checkNeeded`; the numbers are in `TRADES` (`checkEvery`, `checkDays`, `checkListed`, `checkListDays`). The count is read from the ledger since the last check passed; a reversed trade doesn't count.
- It's asked at your offer, at Ready, at your confirmation and in the move's own batch (`withinChecks`).
- A move that uses up someone's count clears their Ready, and both confirmations, on their other trades the check now holds (`clearHeld`): passing it in one trade never finishes another.
- Routes: `POST /api/trades/ID/code` and `/check`. The code uses sign-in's sender, limits and code, now shared in `code-mail.ts`, under its own row: neither code works for the other.
- `trade_checks` (new table: account, time, count, trade) is kept 400 days, and is in Download my data and Delete account.
- The Payments tab lists accounts with two or more checks in 30 days, linked to their trades. It stops nobody.

**Changed checks (old → new)**
- `signup.spec`, the keyboard test: 7 forms → 8 (the trade check). The new one, part of its page as the sign-up box is, is left out of "back in its place" once the keyboard closes.
- `account-data`: the pinned tables → with `trade_checks`. `permissions-table`: two rows for the new routes.
- Added, nothing removed: `trades.test.ts` "the emailed check" (9 tests), core `trades.test.ts` (`checkNeeded`), `payments-admin` (the list), `trade-confirm` (the pulse), `handbook`, `shop-words`, `server-lines` (the lines), and two tests in `trades.spec` (the card at every key size; nothing shows through the row, which fails on the old page).
- No guard test of `docs/rules/eric.md` is changed.

**New English texts to translate:** `trades.checkFull`, `trades.checkWith`, `trades.checkSent`, `trades.checkDone`, `signin.confirm.whyTrades`, `server.trade.check`, `server.trade.checkWith`, `server.trade.noCheck`.

**Local, on main ce63402b9:** typecheck clean. Unit tests of the touched files pass, and so do `trades.spec` and `signup.spec` (phone). With the batch's guard, the cleared Ready or the list's index switched off, its test fails. No code was emailed for real: the tests stand in for the mail service.

Pictures: branch `stills/trade-check-in` (taken on the plain background). Note: `docs/decisions/2026-12-25-trade-check.md`. **Lane:** full (stored data, trades).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs1ic9CAtvob3dcFb1
