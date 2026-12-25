# Trades before the opening (Dec 25, 2026)

The director's calls before friend trades open to players. The switch (`TRADES.enabled`) stays off.

- **A new account trades after 7 days** (`TRADES.newAccountDays`), however it signed up. All waits run at once; the last to end counts.
- **An account whose coins are below zero can't trade** until it earns them back. It sees the hold's line. Its friend only sees that it isn't
  Ready. Checked at the offer, each confirmation and in the move's own batch.
- **What a beta tester gets, or uses a forge on, after their starting coins stays with them.** The time is the grant's ledger row, so no new
  column. It counts what a trade brought too, and an older item an admin puts back (accepted). The line says "after we gave you coins", as
  the tester's mark isn't told to players.
- **Every greyed item says why** when it's tapped, in the page's floating note. This follows the coin page's Buy (`docs/areas/payments.md`:
  "each Buy greyed with its line (a tap shows it)"). A friend's missing email is said, as they can fix it. A hold, coins below zero, a new account
  and a new sign-in are private, so those stay "Not ready".
- **Coin packs aren't sold in Saskatchewan and Manitoba** (`PAYMENTS.buyers.notIn`; why: `2026-12-25-sales-tax.md`). The province is where the
  request comes from, not the card's address: accepted for the opening. A region Cloudflare doesn't know is sold to.
