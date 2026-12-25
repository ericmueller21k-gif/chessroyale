# Trades before the opening (Dec 25, 2026)

The director's calls before friend trades open to players. The switch (`TRADES.enabled`) stays off.

- **A new account trades after 7 days** (`TRADES.newAccountDays`), however it signed up. The waits on an account run at once and the one that
  ends last counts. An account that adds an email already waited 7 days; now every account does.
- **An account whose coins are below zero can't trade** until it earns them back. It sees the hold's line. Its friend only sees that it isn't
  Ready. The rule is read at the offer, at each confirmation and again in the move's own batch.
- **What a beta tester gets after their starting coins stays with them.** The time comes from the grant's ledger row, so no new column. It
  counts what they got in a trade too. The line says "after we gave you coins", as the tester's mark isn't told to players.
- **Every greyed item says why** when it's tapped, in the page's floating note, so no card grows. A friend's missing email is said, as they can
  fix it. A hold, coins below zero, a new account and a new sign-in are private, so those stay "Not ready".
- **Coin packs aren't sold in Saskatchewan and Manitoba** (`PAYMENTS.buyers.notIn`; why: `2026-12-25-sales-tax.md`). A region Cloudflare doesn't
  know is sold to, as its country is.
