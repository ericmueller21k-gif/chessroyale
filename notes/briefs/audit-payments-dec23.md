# Audit: the payments and coins (Eric, Dec 23: "with the payment stuff")

Payments are built and off (`PAYMENTS.live` false; Stripe in test mode). Read `docs/areas/payments.md`, the shop and accounts pages, and `ledger.ts`. **Anything that makes or loses coins or money goes to the director and in your report on the branch.** The rest on `review/payments-dec23`.
1. **Every way coins and items come in or go out**, with today's new ones: champions, capsules, chests, tester coins, trades, returns, refunds, chargebacks. Two tabs, a double tap, a lost answer, a retry, a deleted account, a paused shop: run them against the local server at once and
   check the wallet, the ledger and the items agree after each.
2. **The whole purchase, as a player sees it,** phone and computer, with the stand-in: every message, every greyed button's reason, a declined card, closing the page halfway, coming back late.
3. **Before the switch goes on:** what's left that is ours, what is only Eric's (as short steps he can follow), and what must be decided. Check each against the code, not the old lists.
4. Prices, odds and refund words: do the Handbook, the terms and the screens say the same as the code?
Ranked, with the size of each fix. No Stripe call, live or test.
