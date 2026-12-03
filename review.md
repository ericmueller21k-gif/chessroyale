# The money, with fresh eyes

`main` at `97b98d4`, Dec 3, 2026. Probes: `probes/probe-money.test.ts` (copy it to `packages/server/test/` and run it with vitest:
7 tests, each states what an outsider expects, all 7 fail on `main`; nothing under review is changed).

**The short version.** The ledger and the purchase code are careful. I tried double taps, replays, read-then-write races and every
order of spend, refund, item return, support refund and chargeback, and found no way to pay twice, lose a coin or take a balance
out of step with its ledger. The holes are around that code. No real money moves yet (Stripe is PR 8), so none of this has cost a
dollar. That is also the main finding: the part that touches money is the part that isn't built.

## 1. The gaping issues, worst first

1. **Coins, XP, crates, keys and boss tokens for HTTP calls, with no chess played. Live today for any signed-in account.**
   `POST /api/xp/solo/start`, wait 30 minutes, `POST /api/results {placement:1, players:1, mode:"boss", game, moves:30, won:true}`.
   The server checks only its own clock; the moves, the win and the mode are the device's word (`api.ts:1020-1053`, `1044`;
   `xp.ts:383`). Four posts a day pay the whole solo cap: probe 1 got **216 coins, 1,600 to 1,900 XP, 3 to 4 crates and 2 keys**
   (the daily reward, level rewards, and "Win a Boss Battle", also the device's word): about $2 of coin packs a day per account
   plus the keys, from a 10-line script. Boss tokens the same way: `/api/boss/solo/start`, wait 5 minutes, `/finish`
   (`boss-tokens.ts:178`; probe 1b). Items can't be traded, so the damage is to sales, not to other players: nobody who can
   write a loop needs to buy coins or keys.
2. **"Not on sale" is a sentence, not a switch.** `PAYMENTS.live` is `false` (`settings.ts:4361`) and only the Handbook reads it.
   `GET /api/buy` answers "you may buy" with every pack tappable, the band question is asked and stored, and `recordCheckout`
   accepts a `cs_live_` session (`purchases.ts:267`, `399`; core `payments.ts:240`; probe 2). On production today the coin screen
   asks a real player's birth month and then ends at "Test payments are off on this site." Sales stay closed only because PR 8
   isn't merged, and coins stay unfree only because `TEST_SWITCHES` is unset: that one variable turns on `/api/buy/fake` (the
   real credit, no payment), forced Transcendent and Shiny rolls and seeded claw wins.
3. **A pack bought while the balance is below zero is sold as 520 coins and isn't.** After one chargeback Buy stays open and the
   pack card says 520. Pay $4.99 at -300 and the balance shows 220; Refund a minute later gives $2.11 and zeroes the purchase.
   At -520 or lower Refund is refused with "You've spent the coins from this purchase", which is false (core `payments.ts:335-336`;
   `purchases.ts:977`; probe 4 shows the first case). The terms say coins you *earn* pay a chargeback back. Nothing says coins you buy do, or that the
   14-day refund doesn't cover them.
4. **The hold and the two-chargeback rule are per account, and Delete account resets them.** `refund_count`, `hold_until` and
   `chargebacks` live on the users row (`purchases.ts:328`, `1216`); only a *closed* account's identity is kept
   (`closedIdentityRows`, `:203`). Three refunds, hold, Delete account, sign in with the same email: not held, counts 0 (probe
   3a). One chargeback, delete, again: never the 2nd (probe 3b). Each cycle costs a kept card fee or a dispute fee, and because
   chargebacks are never fought and opened items stay, each account life gets one pack of crate openings free. The area page
   lists this as open; it should block launch.
5. **Coins first, money second, and today there is no second try.** A refund takes the coins in one batch and then calls the
   seam once (`purchases.ts:931`); a failure leaves the row `pending` and nothing retries it (the cron is PR 8's). If the
   player then goes to the bank on a part-refunded purchase, the chargeback counts against them and takes the spent coins
   below zero (`:1144` skips only `refunded`; probe 5). The terms promise the opposite.

## 2. Promised, and the code doesn't do it

- **"If you charged back because we … didn't refund what we owed you, it doesn't count against you"** (`Legal.tsx:512`): it counts
  (probe 5), and no admin action uncounts. Reopen and Lift hold leave `chargebacks` and `refund_count` as they are, so the next
  one closes or holds again.
- **"Coin packs aren't on sale yet"** (Handbook): the server says they are (issue 2).
- **"A crate key costs 100 coins" and "everything else costs coins"** (`content.ts:406`, the terms): nothing costs coins. The coin
  shop is free (`accounts.ts:1504`, `SHOP_FREE`), and keys, crates and the bundle answer "Buying opens soon." There is no server
  route that sells a key. The shop card prices the key at 50 with 100 struck through; the Handbook says 100.
- **"Every crate's odds are in Crates and items"** (`Legal.tsx:483`): the claw machine's 25% (`settings.ts:5507`) is in neither the
  Handbook nor the machine's screen. It turns a token into a crate one time in four, against 3 tokens for a sure one.
- **Sales records "for 7 years"** (`Legal.tsx:203`): kept for good; nothing erases them (the area page says so).
- **"$50 in each calendar month"** (`Legal.tsx:501`): the month turns at 08:00 UTC on the 1st.

## 3. What doesn't earn its place, and what's missing

Doesn't earn its place:
- **About 2,100 lines of purchase and admin code, and more of tests, in front of zero payments and zero things to spend on.**
  The hard half (webhook signatures, late and repeated events, Stripe refusing a refund, disputes) isn't written, and it will
  bend this half. Refund everything's count key (`claimall:<ref>:<nonce>`, "covered" presses) is the plain case: pages of
  subtlety so two admin presses count once toward a hold that Lift hold fixes in one click.
- **The daily ledger check has reported the same 4 accounts since the backfill was shelved on Nov 7** (`shop.md`). An alarm
  that always rings catches nothing; the backfill is one admin POST. It also reads every balance against the whole ledger in
  one statement per table (`ledger.ts:488`), which will get slow as items grow.
- **The order number is a hash worked out at every read.** `findOrder` loads and hashes every paid purchase ever
  (`purchases.ts:772`). Store it in an indexed column at checkout.

Missing:
- **Stripe, and a daily check against Stripe.** The ledger check compares our tables with our own ledger. Nothing will compare
  paid sessions, refunds and disputes at Stripe with `purchases` and `refunds`, which is the check that finds lost money.
- **A coin sink** (keys and crates for coins), before anything is sold.
- **Refund counts kept by hashed identity,** as `closed_identities` already does for closed accounts.
- **A refund of unspent paid coins when an account is closed.** Today they sit 90 days and are erased unless the player emails.
- **Buy greyed, or the real number shown, while the balance is below zero.**
- **One line a day of coins minted by reason and coins spent.** Issue 1 would show there in a day.

## 4. The one change I'd make first

Make `PAYMENTS.live` the server's switch now, before PR 8: while it's off, `buyAnswer` refuses with its own line, no band is
asked or stored, and `recordCheckout` and the stand-in checkout refuse. It is a few lines in core's `payments.ts` and it turns
"sales are closed because a PR hasn't merged and a variable is unset" into "sales are closed because we said so." Then nothing
else on this page can cost a player or Eric a cent until each item is fixed on purpose. Next, before any pack is sold: solo pays
no coins, crates, keys or tokens on the device's word (issue 1), and the hold follows the identity (issue 4).
