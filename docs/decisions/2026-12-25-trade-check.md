# After 18 items in a week, a trade asks for an emailed code (Dec 25, 2026)

An account that received `TRADES.checkEvery` (18) items in trades and gifts in `TRADES.checkDays` (7) confirms with a code emailed to it before
it receives more. Confirming lets it receive 18 more. Giving is never stopped. Trading is still off for players.

Calls made:

- The count is read from the ledger, so there is no second counter to keep right. A reversed trade doesn't count.
- A trade that would pass 18 asks first, and its line says the total it comes to.
- The code has its own row and email. It never works for signing in, and a sign-in code never works here. The sender and limits are sign-in's.
- The friend sees only "Not ready".
- The card covers the locker's first row, and the locker is greyed until the code is in, so nothing moves. A short phone's page scrolls until the
  whole card shows.
- While a check holds a trade, the receiver's Ready on it is cleared, and both confirmations. Passing the check in one trade never finishes
  another by what was pressed before.
- A code already sent that still works is said to its owner only, so the card opens ready for it. After an email
  that failed to go out, a card opened again still says a code was sent, for up to 10 minutes. Accepted: Send a new code works after 30 seconds.
- Each check is kept `keepDays` (400), as a trade's record is. The Payments tab lists accounts with two or more in 30 days. The list stops nobody.
