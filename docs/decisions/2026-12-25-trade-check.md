# After 18 items in a week, a trade asks for an emailed code (Dec 25, 2026)

An account that received `TRADES.checkEvery` (18) items in trades and gifts in `TRADES.checkDays` (7) enters a code emailed to it before it
receives more. The code lets it receive 18 more. Giving is never stopped. Trading is still off for players. How it works: `docs/areas/shop.md`.

Calls made:

- The count is read from the ledger, so there is no second counter to keep right.
- A trade that would pass 18 asks first, and its line says the total it comes to.
- The code never works for signing in, and a sign-in code never works here.
- The card covers the locker's first row, and the locker is greyed until the code is in, so nothing moves.
- While a check holds a trade, the receiver's Ready and both confirmations are cleared. Passing the check in one trade never finishes another.
- After an email that failed to go out, a card opened again still says a code was sent, for up to 10 minutes. Accepted: Send a new code works
  after 30 seconds.
- Each check is kept 400 days, as a trade's record is. The Payments tab's list of accounts with two or more in 30 days stops nobody.
