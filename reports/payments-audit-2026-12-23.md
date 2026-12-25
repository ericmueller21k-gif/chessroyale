# Payments and coins: the audit of December 23, 2026

Run at `18911aa3` with the stand-in checkout, on the local server only. No Stripe call was made, live or test, and no game code changed. "Run" means I saw it happen. "Read" means I only read the code. Line numbers are from that commit.

## What held (run)

- **Two tabs, double taps and lost answers:** key, crate, bundle, champion, claw, boss crate, crate open, boost crate and admin grant were each sent six times at once with two request ids, then once more with the first answer cut off. No id counted twice. The boss crate's and the boost crate's last try was refused because the account had run out, so their cut-off answer wasn't tested. The forge was refused every time, because the account had nothing to forge.
- **Pay and Refund pressed four times at once:** two purchases went through and two were refused with "Another checkout is open." One refund went through and three were refused.
- **Delete account during six other requests:** no row was left in the 14 tables I checked.
- **The shop paused (`PAUSE_SHOP`):** all nine buying and opening routes I tried answered 503 with the shop's line. Buying coins and refunding them still worked, as designed.
- **Wallet against ledger:** no mismatch on any account left in the main run's database.
- **Odds:** 400,000 rolls each of the champions, their colors, the item colors, the tiers of the Winter, Beta and Spring Crates, the bundle, the Boss Crate card and the bonus crate matched the Handbook. I didn't roll a boss crate's own contents, the Mythic Crate or the claw.
- **Prices and refund words:** the Handbook builds its prices, and the terms their ages and limits, from the settings. The 14 days, the 2 returns, the 90-day pause and the second chargeback read the same in the Handbook or the terms as in the code, except for finding 4.

## What a player would notice, ranked

1. **Coming back from Stripe with the Back button leaves Pay and Cancel greyed (run, Chromium).** The browser shows the page as it was left, and `busy` is never cleared (`Coins.tsx:212`). Escape closes the card, which a phone doesn't have. Safari also keeps pages this way, but I didn't run it there. *Small: clear `busy` on `pageshow` when the page was kept.*
2. **A dropped connection shows the browser's own words, "Failed to fetch" (run, phone and computer).** It shows on Pay, on Refund, and on the way back from Stripe, where the player may already have paid. `gaveUp` in `account.ts` only rewrites a timeout. *Small: use the `NO_ANSWER` line for every failed request, and on the way back say that paid coins will still arrive.*
3. **Late coins don't show until something else reloads the count (run).** The way back asks five times, about 8 seconds in all, then stops with "Your coins will show up in a moment." Coins credited after that were in the wallet, but the count on screen didn't move. *Small: ask again more slowly, and when the page is looked at again.*
4. **The refund words don't say that crates can't be returned (read).** The Handbook names only crate keys and random champions. A return takes only the shop's own items (`returnItem`, `purchases.ts:1447`), so an unopened crate bought with coins can't go back. *Words only.*
5. **A refund whose answer was lost, pressed again, says "This purchase has been refunded." and still offers Refund (run).** The money is right, but the player never sees the amount or the thank-you. *Small.*
6. **An account that can't buy still gets the "Heads up" card about buying first (run: balance below zero, and on hold).** *Small: skip it when the account has a line of its own.*
7. **A balance below zero reads "-1050" in the shop, without the comma (run).** *Tiny.*
8. **The Weekly Cup rules say "cancelled" (read, `content.ts:377`).** *Words only.*

Not run: Stripe's own page, so no declined card. A decline happens there, and our side only sees the player come back unpaid. I also didn't run `PAUSE_PAYMENTS`, and I didn't look at every key size.

## Before the switch goes on

### Ours

- [ ] The fixes already with the director, then findings 1 to 3 above.
- [ ] **Payments without a card.** Checkout asks for `card` only (`stripe.ts:168`), but the director's note of December 13 says Stripe's page also offered Bank and Klarna through Link. Those have no card country, and the credit refuses an unknown country and refunds it (`purchases.ts:621`). Turn Link off (Eric's step 3) or handle it in code.
- [ ] **Two things support does by hand:** a dispute closed as won, and a refund that failed at Stripe. Both only send an alert (`checkout.ts`, the webhook). *Medium to build, or write the steps in `RUNBOOK.md`.*
- [ ] **Settle the test sales while the test key is still in:** refund every `cs_test_` purchase and leave none pending.
- [ ] **In the pull request that sets `PAYMENTS.live`:** the privacy page's "once purchases open" (`Legal.tsx:402`) and the draft note above it (line 74) are typed by hand. The Handbook's "aren't on sale yet" line goes by itself.
- [ ] **Old lines in our docs:** the three switches I checked in `docs/launch-checklist.md` have moved (`LAUNCH.launched` 5761 to 6298, `GLOBAL_CHAT_BOTS` 5433 to 5960, `SHOP_FREE` 84 to 85). `docs/areas/payments.md` still says only crate keys sell for coins; crates and champions do too.

### Only Eric, in this order

I can't see the dashboards, so some of these may be done already.

1. In Stripe, finish activating the business account, including the bank account.
2. In Stripe, turn on email receipts for successful payments and refunds.
3. In Stripe's payment methods, turn off Link, Klarna and bank payments. Leave cards, Apple Pay and Google Pay on.
4. In Stripe Tax, turn tax on if you decide to collect it. The game adds tax only while it's active there.
5. In Stripe's live mode, add a webhook to `https://hunchess.com/api/stripe/webhook` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.funds_withdrawn`, `charge.dispute.closed`, `refund.failed` and `refund.updated`.
6. In Cloudflare Access, let `/api/stripe/webhook`, `/refunds`, `/prices` and `/contact` through, if the site is still private then.
7. In the Worker's variables, check that `TEST_SWITCHES` and `SALES_TEST` aren't set.
8. Last, after the test sales are settled, replace `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` with the live ones. A session then sets `PAYMENTS.live` after your OK.

### To decide

- **The loot-box rules.** `ROADMAP.md` and the launch checklist both ask for them before any crate costs real money. I found no decision file that settles them. Bought coins can buy crates and random champions, so this comes before the switch. The odds are already shown, and buying is 16 and up in the US and Canada.
- **Sales tax:** whether to collect it from the first day, and where.
- **How long a kept sale names its Stripe payment** after disputes can no longer be opened (`docs/areas/payments.md`, "Retention").
