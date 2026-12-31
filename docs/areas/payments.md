# Payments: buying coins

Lane: the director (money, stored data: the full lane). The approved design: [2026-11-17-payments-design.md](../decisions/2026-11-17-payments-design.md)
(its table 13 is the build's order); Eric's answers: `notes/briefs/payments-answers.md` on branch `claude/director-notes`.

## How it works today

- **The coin pop-up** (PR 7, Dec 2, made a pop-up the same day: [2026-12-02-coin-screen.md](../decisions/2026-12-02-coin-screen.md),
  [2026-12-02-coin-shop-popup.md](../decisions/2026-12-02-coin-shop-popup.md); `screens/Coins.tsx` `CoinsPopup`, the app's `payments.ts`):
  the shop's coin count opens it over the shop, most of the screen, in the crate room's blue (light mode too), a layer (`PageLayer`): its ✕,
  Escape, a tap outside and the back gesture close it. While it's open the page under it doesn't scroll (`html:has(.coins-scrim)`), and on
  the upright tablet the whole pop-up, its moments with it, is the phone's card zoomed by `--tz` (Dec 2,
  [2026-12-02-coin-headsup-centered.md](../decisions/2026-12-02-coin-headsup-centered.md)). A heads-up comes first at every visit until its "Don't show this again" is ticked
  (`users.buy_notice_off`; `GET /api/buy`'s `headsUp`, `POST /api/buy/heads-up`; asked once your account is in, "Loading…" until then: Dec 4,
  [2026-12-04-flakes.md](../decisions/2026-12-04-flakes.md)). Then your coins, one Play to earn line, the line box, the
  packs as cards (each "or about N games of play" and how many crates it opens with keys, `cratesLine`; **Best value** on the pack with the most coins per dollar among those on sale and a
  "+N%" chip against the pack giving the fewest, both computed: `bestValue`, `morePercent`; no "Most popular" until real sales give it a
  basis; greyed with the server's line, a tap shows it and, while held, posts `/api/buy/tap` at most once a minute), the band question
  at the first Buy, the checkout (its license line and Terms link above Pay, `LicenseLine`), the first purchase's one-time pop-up (`first` from the checkout; owed until the player closes it, whatever other payment's answer comes: Dec 31, [2026-12-31-first-purchase-words.md](../decisions/2026-12-31-first-purchase-words.md)), the tax line, and one bottom line:
  "Refunds and chargebacks ›" (the Handbook at Refunds: `onHandbook`, else `/refunds` in a new tab) and "Your purchases ›". **The packs are the server's** (`packRows`, review M2): once `GET /api/buy` answers, its packs with its coins and prices, and the
  checkout gets the server's pack; the app's own only as greyed placeholders while loading; the rows keep the app's order, a pack the
  answer left out greyed in its place, then any pack only the server sells (the delta review's n1). Your profile shows "Total coins N · Refundable N", both from one read of `GET /api/buy/purchases` ("…" while loading or failed);
  it, Settings → ACCOUNT and the coin pop-up open **Purchases** (that read: the coins, the refundable total, each paid purchase with its
  order number, newest first). A guest where sign-in is set up sees the line and Settings → Purchases greyed, and a tap opens the sign-up
  prompt. **The order number** comes from the checkout's session (`orderNumber`: the first 12 bytes of its SHA-256, in fours); support finds
  a purchase by it with `findOrder`, a deleted account's kept sale too. The ledger `ref` is never shown, emailed or sent to Stripe (review
  M1). **The checkout is Stripe's form in a window over the game** (Dec 30; [2026-12-30-stripe-window.md](../decisions/2026-12-30-stripe-window.md);
  the app's `StripeCheckout`, `StripeWindow`, `stripe-form.ts`; `checkout.ts`, `stripe.ts`): the card loads Stripe's script, Pay posts **`POST /api/buy/checkout`** {pack, cents shown, request id, embedded}
  and the window opens on the answer's secret; its ✕, Escape or one Back closes only it (Escape does nothing while the cursor is in Stripe's form: the key goes to its frame), and a payment that went through anyway still shows. It needs `STRIPE_PUBLISHABLE_KEY` of the secret key's
  own kind (`publishableKey`; `GET /api/buy` `stripeKey`). Without it, or when the script or the form takes over `PAYMENTS.stripeWaitMs`, Pay goes to **Stripe's own page** as before (PR 8, Dec 13; [2026-12-13-stripe-test-mode.md](../decisions/2026-12-13-stripe-test-mode.md)). Under Pay: "Stripe takes the payment."
  After the form, or back at `/shop?paid=<session>`, the coin pop-up asks **`POST /api/buy/paid`** (credited from Stripe's word, never the
  address's: "N coins added."; `?paid=canceled`: no money taken; no answer, or not paid yet: it keeps asking as `PAYMENTS.paidAsk` says, `watchPaid`, Dec 23). Then **the coin reveal** (Dec 13,
  [2026-12-13-coin-reveal-and-best-value.md](../decisions/2026-12-13-coin-reveal-and-best-value.md); `components/CoinReveal.tsx`,
  `PAYMENTS.reveal`): coins drop onto the pack's pile and a bonus pile beside it (`revealSplit`: the base at the 200 pack's rate, so the
  bonus is the chip's "+N%"), with the end screen's coin sounds; once per checkout on a device (`revealShown`), before the first purchase's pop-up. A test key sells to admins only ("Test mode: no real money."), even
  with `PAYMENTS.live` on; a live key sells to everyone while it's on, else to nobody (`salesFor`). With no key and TEST_SWITCHES on (the e2e), the stand-in `POST /api/buy/fake` stays. With no key anywhere else, packs aren't on
  sale, whatever `PAYMENTS.live` says (Dec 26: they showed prices and ended at a checkout nobody could pay).
- **Refunds** (PR 9, Dec 2; [2026-12-02-refunds.md](../decisions/2026-12-02-refunds.md); purchases.ts `refundCoins`, core's `refundOffer`):
  each purchase in Purchases has its Refund all the time: "Refund $4.99 (520 coins)" while it applies, else greyed "Refund" with the
  server's reason under it (`REFUND_LINES`: past 14 days, spent, refunded, charged back, held; three lines' room, the longest reason's at
  320 px, so every row is one height at every width; a purchase whose coins are unspent but the wallet holds none of them, after a
  chargeback or support's refund of another, says `REFUND_LINES.lowBalance`, never "spent": Dec 3). A tap asks first, then **`POST /api/buy/refund`** {order} (the order number: the server finds the account's own purchase by it, never
  another's): its unspent coins (no more than the wallet holds) and the price × those coins ÷ the pack's coins (before tax, rounded down;
  the tax paid goes back in the same proportion). **Coins first, money second:** one op `refund:<ref>` takes the coins and the
  purchase's unspent coins to 0 (ledger.ts `takeBackLegs`), marks it `refunded` (the whole pack) or `part_refunded` with
  `refunded_cents` (before tax), writes the refunds row (kind `coins`, pending) and counts toward the hold (`holdCount`), guarded on the
  read (read again once); then the money through the server's seam **`SendRefund`** (stripe.ts `refundSender`: Stripe's Refund API, the payment's refunds listed first so a key used before is never sent twice; a `fake_` session's is
  sent at once; key `<session>:<kind>`, never a ref). A purchase is refunded once. **Money that failed to send is sent again** (Dec 3, the
  money review's issue 5; [2026-12-03-unsent-refunds.md](../decisions/2026-12-03-unsent-refunds.md); `retryRefunds`): the Worker's 15-minute
  schedule sends each `pending` row again by the same key, for `PAYMENTS.refundRetryHours` (23) after it was made (inside Stripe's 24 hours,
  so it can't refund twice), at most `refundRetryPerRun` (20) a run; later ones wait for support, and ops is alerted (`stuckRefunds`). Opened items stay. Then the refund message (Eric's
  words; **`POST /api/buy/refund/comment`** {order, comment}: Submit greyed until there's text, kept once, `commentMax`). Refunds work
  while paused (`PAUSE_PAYMENTS`). **While held, Refund is greyed** with `REFUND_LINES.held` (no reason, no date) and refused, the write
  guarded on it too (Eric, Dec 2: "abuse quietly greys refunds (the hold)"); support's email path still refunds. **The refund flow's
  moments** (Refund?, the refund message, Return?, the chargeback notice) are the app's normal card (`RefundCard`, Coins.tsx: `fd-sheet`,
  the sign-up prompt's look, light and dark) with its normal buttons, never the FF window (Eric, Dec 2: "keep our normal color scheme
  ... we don't want the blue there"). The coin pop-up's own moments (PR 7) keep `CoinDialog`, the same plain card.
- **Item returns** (PR 9; Eric, Dec 2: "we'll just give everyone 2"; `returnItem`, `itemReturns`): Purchases lists the coin shop items you
  bought with coins and still have (never one got free, a starter or an admin's copy) and how many returns are left
  (`PAYMENTS.itemReturns`, 2 for life, no time limit). **`POST /api/buy/return`** {item, again?} (`again`: pressed again after no answer, the return already made is answered, as a refund's): one op `return:<buy op>` takes the item (and off
  if worn) and gives its price back where it came from (each purchase it drew on still `paid` gets its share; the rest is earned), guarded
  on the count in its statement. A returned item can be bought again: its buy op is `shop:<ledger id>:<item>:r<n>` (`shopOpId`). Returns
  move no money, so they don't count toward the hold.
- **Chargebacks** (PR 9; `chargeback`, from the webhook once a dispute is real, by payment intent, `opened` when it became one (ms); one
  that closes the account has the live hub forget it and its open checkouts closed): never fought. Every coin of the purchase not
  refunded already comes back off the wallet (it can go below zero: earned coins pay it back first), its unspent coins to 0, `disputed`,
  `chargebacks` + 1 and the hold's count, in one batch keyed by its refunds row (`chargeback:<ref>`, once). Its one-time message shows on
  home the next time the app opens (`chargebackNotice` in `/api/me` while `chargebacks` > `chargeback_seen`; **`POST /api/buy/notice`**).
  **The 2nd closes the account** in the same batch (`closed_at`, `closed_reason` "chargebacks", every session ended); its sign-in is
  refused by email (403, `BUY_LINES.closed`) and Google (`?signin=closed`, the same line on home) (`closedSignIn`, api.ts). The device isn't
  banned. **Others see a closed account as a deleted one** (Dec 2; [2026-12-02-closed-accounts.md](../decisions/2026-12-02-closed-accounts.md)):
  no profile (404, "No such player."), out of friends' lists, requests, invites, blocks and the player search and refused as a target
  (`friends.ts`: "No such player.", as for a deleted one), off every ladder and its count (`LEFT_OUT`, ranked-schema.ts) and out of
  the profile's "Top N%" count, "Deleted account" in its opponents' 1 v 1 games (`rankedSummary`), unnamed in the others' downloads (1 v 1
  games, friends, requests, blocks, invites: `rankedDownload`, account-data.ts), and not among a Battle Tower party copy's mates (`GET
  /api/tower`; tower.ts `namesOf`); its rows stay (they still count toward a friend's caps; its id stays in the copy's `members`), so a
  Reopen brings it all back. **After `PAYMENTS.closed.keepDays` (90) days it's erased** (7 for a player under the age, `PLAYER_AGE.closedDays`; `closings.ts` `keptDays`) as Delete account erases
  it, by the Worker's 15-minute schedule (`eraseClosed`, account-data.ts; people before practice players, the oldest closing first, at most `erasePerRun` (5) a run, each in
  its own batch; the live hub forgets it, also when the batch's answer is lost): from the closing's own minute on day 90, the moment Reopen
  stops. An erase that fails (twice in a run) is counted on /admin/ops and **marked**: one `payments_log` row ("erase failed", by
  `schedule`, `op_id` `erasefail:<id>`, its time the last failure), and a marked account goes after every other one due, so a few that keep
  failing never hold up the rest; the morning digest says how many are marked (alerts.ts), and the mark goes with the account's other log
  rows when it's finally erased. Its erase is
  `deleteAccount` with an `EraseBy` whose first statement is its `payments_log` row ("erase", by `schedule`), written only while the account
  is still closed past its 90 days and its fair-play case is as read; otherwise its `by` is NULL, which the table refuses, so the whole
  batch is refused (a Reopen or another run meanwhile; a case changed meanwhile is read again once). A banned one keeps fair play's file
  while the ban stands, as Delete account keeps it. **Its email can't buy again** (Eric, Dec 2;
  [2026-12-02-closed-email-cant-buy.md](../decisions/2026-12-02-closed-email-cant-buy.md)): the chargeback that closes an account keeps its email and Google id
  hashed (`identityHashes`, identity.ts: the email normalized, as fair play's) in `closed_identities`, with no account
  (`closedIdentityRows`), so its 90 days are barred too; a Reopen deletes them; every erase (the schedule's, an admin's Erase) writes them
  again with the erase's time, and they're kept `PAYMENTS.closed.barYears` (7) years from it (`eraseClosed` deletes older rows after each
  run's erases, a failure counted with theirs). Once erased, nobody can lift an account's bar for those 7 years except an admin by hand
  in SQL (`DELETE FROM closed_identities` with its hashes): there's no account left to Reopen.
  A new account with either is `barred` (core's `BuyFacts`; `closedBefore`, purchases.ts): every Buy says the hold's line ("Purchasing isn't
  available on this account.", no reason, no date), its band isn't asked, and the checkout's statement refuses it too. It plays as any
  other; its own download says `closedAccountBefore`. A deleted account's kept sale: only its record. **A dispute on a purchase refunded in full already** (by the player or support)
  is recorded (its refunds row, the price, `lost`) and the purchase marked `disputed`, but it isn't a chargeback: no coins, no count, no
  hold, no message, never closing (we accept the loss and never fight it; the review's finding 1). A part refund's dispute still counts,
  unless its refund's money never went (a refunds row still `pending`, made before the dispute opened: `chargeback`'s `opened`, Stripe's
  `dispute.created`, in milliseconds): then the coins the purchase still holds come back, spent ones too, but it doesn't count (no count,
  hold, message or closing; the terms' carve-out). A Refund pressed after the dispute opened failed because of it and counts as any
  chargeback, a Refund in full too (it takes 0 coins); the chargeback's row records the price less the refunds whose money went
  ([2026-12-03-refund-after-dispute.md](../decisions/2026-12-03-refund-after-dispute.md)). A refund still pending is `void` either way.
  **Won, it's undone by an admin** (Dec 25; [2026-12-25-dispute-won.md](../decisions/2026-12-25-dispute-won.md); `undoPlan`, `undoChargeback`):
  the coins its own row and ledger op say it took (less the share of money sent back by hand since), its count, and the hold or closing
  it caused (the closing within its 90 days), in whatever order an account's chargebacks are undone. Its row goes `lost` → `won`, the
  purchase back to its status before, and a refund it stopped (`stopped` = 1) is sent, unless support sent it by hand first
  (`dashboardRefund` settles it, `voidReturned` when the whole payment went back). A deleted account's: only the records. The bank taking the money back after that is a new chargeback (`chargeback:<ref>:2`).
- **The email path** (PR 9; Eric, Dec 2): the Handbook's Refunds chapter asks players to email support with their order number. Support refunds
  that purchase in full, any age, no review: **`POST /api/admin/payments/refund`** {order} (admins only, ops-admin.ts; `claimRefund`): all
  its money not refunded yet and all its coins not taken back (spent ones too, below zero if they must), `refunded`, kind `claim`, one
  count toward the hold, op `claim:<ref>`; a deleted account's kept sale: the money and the record. Each one is logged with the admin's
  email and the order (`support refund of order … by admin:…`), and in the Payments tab's log (PR 10). It works while the account is held.
  The Payments tab's Refund in full is the same, as a button. "No review" means the player's reasons aren't weighed. Money going out
  is still Eric's to approve (ROADMAP.md, "Launch readiness"): an AI session prepares the refund (the order, the amount, that it isn't
  refunded already) and Eric approves it, as `RUNBOOK.md`, "A payment problem or a refund," says.
- **The admins' Payments tab** (PR 10, Dec 2; [2026-12-02-payments-admin.md](../decisions/2026-12-02-payments-admin.md);
  `payments-admin.ts`): **`/admin/payments`** (every `/admin/*` path reaches the Worker first: `wrangler.jsonc`), beside Fair play in a tab
  bar on both pages (`adminPage`'s `tab`), admins only (an email in
  `ADMIN_EMAILS`, signed in: fair play's gate, never the reviewer's token; anyone else gets "Not found"). **Lists**, newest first,
  `PAYMENTS.admin.pageRows` (25) a page each with Newer and Older (greyed when there's none): Refunds (when, account, order, pack, money and
  coins, by the player or support, sent or pending, the comment), Chargebacks (when, account, order, money, 1st or 2nd among the ones that
  counted, else "not counted", and the account now: open, closed or deleted), Holds (every account ever held: the count, until when or
  "ended", Buy taps while held), Closures (when, why, and the minute before which it can be reopened), Trade checks (Dec 25: accounts that passed
  `TRADES.checkListed` or more emailed checks in `checkListDays`, with their trades; [shop.md](shop.md)), and the latest actions. **Find** (`findAccount`): an
  order number, a checkout session, a payment intent, a refund's or dispute's Stripe id, an email, an account id or profile link; the
  account's page has its coins (bought, earned), counts, hold, closing, every purchase (with its order number, session and payment intent),
  refunds and chargebacks, its trades (Dec 17: the newest 50, each with its page and Reverse; [shop.md](shop.md), "Reversing a trade";
  "reversed" is read from the account's own `reverse trade` rows, one read, whatever the Log table's 200 holds), and its log. A deleted account's kept sale is shown alone. **Actions**, each a POST from the page only (the
  origin checked, as fair play's), asked first (`data-confirm`: the browser's confirm, with what it does), then back with what happened;
  each greyed with why when it doesn't apply, and each does nothing a second time: **Refund everything** (`refundEverything`: every purchase
  still `paid` or `part_refunded` refunded in full through support's own claim, at any age, spent coins too, below zero if they must; it
  counts as one refund toward the hold whatever the timing: a press's key is `claimall:<ref>` of the newest purchase it read to refund, and
  its first refund's batch writes its log row and counts (`holdCount`) only if that purchase was paid after the key purchase of every
  counted press, whose row holds the key (`op_id`); a press on the same purchases, even one that starts while another is sending money or
  a retry after a cut-off with a newer purchase paid and refunded in between, refunds what's left, doesn't count, and says so; a purchase
  paid after the last counted press's key purchase counts again; an account deleted before that batch gets the deleted account's row and
  no count), **Refund in full** (one purchase, by its order number;
  only that account's; a deleted account's kept sale counts toward no hold, and its confirm doesn't say it does), **Lift hold**
  (`hold_until` = now; the count stays, so the next refund or chargeback starts a new hold), **Reopen** (`closed_at` and `closed_reason`
  cleared, so it signs in again; while less than `PAYMENTS.closed.keepDays` (90) days have passed since the closing, the write alone
  deciding; the page says "before" that minute, else greyed with the date; its chargebacks stay counted, so another closes it again; at
  its next sign-in it sees the chargeback message once more, for the 2nd that closed it, and its words still hold), **Undo chargeback**
  (Dec 25: a card per disputed purchase says what it would do; greyed until Stripe, asked on each load and again by the press, says every
  dispute of the payment closed and one was won: `undoRefusal`; a reason required), **Take coins** (coins given by mistake: exactly the
  number asked or none, `applySpend`, once per form; a reason required), **Download data** and
  **Erase** (Dec 2; `dataActions`, also on fair play's case page, posting here with `from=fairplay`; for a closed or banned account, which
  can't sign in to Settings; greyed with why for an open account or a deleted one): Download answers the file "Download my data" gives
  (`adminDownload`: `accountDownload` with the live hub's chat lines), for support to email to the account's verified owner (the confirm
  says so), and logs it; Erase deletes it at once as Delete account does (`eraseAccount`: `deleteAccount` with an `EraseBy` guarded by
  "still closed or banned", its fair-play case as read; refused meanwhile, read again once, else "Nothing was erased"), a banned one keeping
  fair play's file, then back to the list (or the case page while fair play's file stays). **The log**
  (`payments_log`): who (`admin:<email>`), when, the account, what, and what it did, written only when the action changed something,
  always in the batch of the change it records: Lift hold's and Reopen's with the change, Refund everything's and Refund in full's in the
  first refund's batch, before any money is sent (so a request cut off there still names the admin), saying "Started on N purchases …
  and not finished" or "pending" until the action ends, then what it did; Erase's with the erase (then the deleted account's, day only);
  Download's before the file is made, though it changes nothing (it hands out everything kept about a person). Its details give days,
  never a time of day. **An admin's own words for why are the row's `reason`, never its `detail`** (Dec 17, a trade's reversal): the admin
  pages show it, "Download my data" never does (`purchasesDownload` reads `detail` only; the privacy policy says the reasons behind
  moderators' decisions come from a person), and a deleted account's kept row loses it (`refundsErase`).
- **Coin packs on sale: `PAYMENTS.live` is the server's switch** (Dec 3, the money review's first change;
  [2026-12-03-sales-switch.md](../decisions/2026-12-03-sales-switch.md); purchases.ts `salesOpen`, core's BuyFacts `onSale`). Off (today,
  until the design's PR 12), every Buy is greyed with "Coin packs aren't on sale yet. You can earn coins by playing." (`BUY_LINES.notOnSale`,
  first in the order, before a guest's), no band is asked or stored, `recordCheckout` refuses (the stand-in checkout's too, `TEST_SWITCHES`
  or not), and the Handbook's Prices section says so. A session paid before it went off is still credited, and refunds work. Each function
  that takes it (`buyStatus`, `answerBand`, `recordCheckout`) defaults to the setting, so a caller that forgets it keeps sales closed. A
  test server opens sales with `SALES_TEST` (the e2e's: [ops.md](ops.md), "Test switches"); the unit tests that buy mock `PAYMENTS.live`.
- **Nothing is sold to players yet** (only admins' test payments: PR 8). Built: the storage (PR 5, Nov 26; [2026-11-26-purchases-storage.md](../decisions/2026-11-26-purchases-storage.md));
  who may buy (PR 6, Nov 26; [2026-11-26-who-may-buy.md](../decisions/2026-11-26-who-may-buy.md)). The coin screen (PR 7, above). Refunds,
  item returns, chargebacks, closing and the email path (PR 9, above). The admins' Payments tab (PR 10, above). Stripe (PR 8, Dec 13: below).
- **Stripe** (PR 8; `stripe.ts`: form-encoded `fetch` with `STRIPE_SECRET_KEY`, no SDK, `Stripe-Version` pinned; `checkout.ts`). The
  session: `mode=payment`, the pack's price inline before tax, cards (and wallets) only, Stripe Tax only while the account's tax settings
  are active, `expires_at` 31 minutes, its Idempotency-Key a hash of the account, the request id and the second, no `client_reference_id`, email or
  metadata. **`POST /api/stripe/webhook`** (`STRIPE_WEBHOOK_SECRET`; missing: 503): the signature checked first (HMAC-SHA256, every
  `v1`, constant time, 300 s), then `checkout.session.completed` (the session read from Stripe and credited), `.expired`, `charge.refunded`
  (a **Dashboard refund**, ours carrying metadata `key` skipped: `dashboardRefund`, once by Stripe's id, the coins back in proportion, all
  of them when in full, one count; one that sends the money of our own pending or failed refund **settles that refund** instead, and the
  retry's list-first takes it as ours too, so nothing is booked or sent twice; the whole payment back, one of ours still pending is void; another amount than what we say went back (counted from the refunds holding at Stripe, never from our rows): ops is told what's still to send, which takes no coins and no count, or that too much went, so Refund in full must take the rest of the coins: `handLine`; ours never asks Stripe for more than is left of the payment, and is void when it's all back; a payment never credited goes back whole whatever Stripe took, so there what Stripe took says when it's all back, never our price; one that failed and is sent again settles its own row), `charge.dispute.created` / `updated` / `funds_withdrawn` / `closed`
  (`heardDispute`: a **bank's inquiry**, status `warning_…`, takes and counts nothing, and ops is told once with its due day and once when it's over, each a `payments_log` row; once it's a real dispute, whichever event says so, it's a chargeback, once per purchase: a second dispute or an appeal takes nothing and tells ops (after an undo, the webhook asks Stripe for the dispute's status first, so a late event changes nothing); `prevented` takes and counts nothing and tells ops, as Stripe's docs don't say whether its money goes back)
  (a refund or a dispute first reads a payment we haven't heard of: `knowPayment`); a dispute closed won (the alert names the order and Undo chargeback) and a failed refund alert ops. A paid session whose amount or currency isn't ours is `unclaimed` and refunded whole. The 15-minute schedule
  sweeps pending checkouts past their minutes (`sweepCheckouts`). Delete account expires its open sessions first.
- **The public pages** (PR 11, Dec 2; [2026-12-02-payments-public-pages.md](../decisions/2026-12-02-payments-public-pages.md)), in the
  Handbook: **Coins and prices** and **Refunds** (`handbook/content.ts`: the packs, a key's price, the refund policy, the pause; every
  number from `PAYMENTS`; the key's price is core's `keyPrice()`, as the Shop's card charges it since Dec 3, and the crates' core's `offerPrice()` since Dec 13; "Coin packs aren't on sale
  yet" while `PAYMENTS.live` is off), and in `screens/Legal.tsx`
  the terms' **Buying coins** (`#hb-buying`: who may buy, chargebacks never contested, the 2nd closing, the carve-out for a lawful
  chargeback, a closed account's `PAYMENTS.closed.keepDays`), the privacy policy's **Purchases** item (and Stripe among those who handle
  data; sales records kept `SALES_KEEP_YEARS` (7) after deleting) and **Contact**. /refunds, /prices and /contact open the Handbook at
  them (`handbook/route.ts`, `PAGE_PATHS`). A change to who may buy, refunds, the hold, closing or what purchases store changes these
  words in the same PR.
- **One coin on screen.** Only coin packs cost money (`PAYMENTS.packs`: $1.99/200, $4.99/520, $9.99/1,100, $19.99/2,300, $49.99/6,550 (6,000 until Dec 13; its id stays `coins-6000`),
  USD, before tax); everything else is earned or bought with coins (since Dec 3 only crate keys sell for coins: [shop.md](shop.md), "The
  Crate Key for coins"). Underneath, each purchase keeps its coins still unspent (`purchases.remaining`):
  **bought** = the sum of `remaining`, **earned** = coins − bought (`coinSplit`; below 0 only after a purchase's coins are taken back).
- **Two ledgers underneath, in the one ledger.** Each purchase's `remaining` is a balance of asset kind `purchase` beside the wallet's
  coins ([shop.md](shop.md), [accounts.md](accounts.md), "The ledger"): the daily check, the backfill and deleting
  cover it as every balance. Its asset id is the purchase's own random **ledger reference** (`purchases.ref`, made at checkout), never
  a Stripe id: Stripe's ids name the buyer and outlive the account, so they never go in the ledger (the review's M1, Nov 26). By rule
  only ledger.ts's legs move `remaining`; the static guard (`ledger.test.ts`) counts each file's writes to `purchases`, not which
  columns they set, so a new write in purchases.ts needs that rule checked by hand.
- **Who may buy** (PR 6; core's `buyAnswer` is the whole rule, pure; the numbers in `PAYMENTS.buyers` and `PAYMENTS.hold`, every line
  a player can see in core's `BUY_LINES`): signed in; buying not paused; 16 or older by the age band; 16-17 at most $50 a buying
  month; in the US or Canada, less two provinces; not held; not closed; not a closed account's email or Google id (`barred`, Dec 2). **`GET /api/buy`** (`buyStatus`, the one answer PR 7 renders): `line` (every
  Buy's greyed line, or null), `askBand` (a Buy asks the band question first; every pack tappable then), `held` (the line is a hold's:
  taps are counted), `leftCents` (16-17's money left this month, else null) and each pack with its own `line` (the account's, or the
  cap's when its price no longer fits, or null). The
  refusals in order, each Buy greyed with its line (a tap shows it):
  0. not on sale (`PAYMENTS.live` off, above): "Coin packs aren't on sale yet. You can earn coins by playing.";
  1. a guest: "Sign in to buy coins.";
  2. paused (**`PAUSE_PAYMENTS`**, its kill switch: [ops.md](ops.md) "Kill switches"; the design's section 1): "Buying is paused for a
     moment." No checkout and no band answer meanwhile; a session already paid is still credited, and refunds work. `PAUSE_SHOP`
     doesn't stop buying coins (it rests the coin shop and crates; a pause of either alone is the narrower switch);
  3. closed (`closed_at`): "This account is closed. Questions: support@hunchess.com" (the sign-in's own line too);
  4. held (now before `hold_until`), or barred (a closed account's email or Google id): "Purchasing isn't available on this account." (no
     reason, no date; a barred account's taps aren't counted);
  5. outside the US and Canada (`request.cf.country`; unknown: not sold): "Coin packs aren't sold in your country yet. You can still
     earn coins by playing.";
  5a. a province in `PAYMENTS.buyers.notIn` (Dec 25: Saskatchewan and Manitoba, by `request.cf.regionCode`; a region not known: sold, as its country is;
     [why](../decisions/2026-12-25-sales-tax.md)): "Coin packs aren't sold in your province yet. You can still earn coins by playing.";
  5b. the wallet below zero (Dec 3, which also stops trading since Dec 25: [shop.md](shop.md); the money review's issue 3; [2026-12-03-below-zero.md](../decisions/2026-12-03-below-zero.md)):
     "You spent coins that were refunded or charged back, so your balance is below zero. Earn it back to buy again." (`BUY_LINES.belowZero`; the
     checkout's statement holds it too). A pack bought there would first pay the debt, so its card's 520 coins wouldn't be what it gave;
  6. the band question due (never answered, or an under-18 band 6 months after its answer): no line, `askBand`;
  7. under 16: "Buying coins is for players 16 and older.";
  8. 16-17, per pack: "Monthly limit for players under 18: $N left." on each pack whose price is more than what's left ($50, $45.01).
- **The age band** (`users.buy_band`: `under-16`, `16-17`, `18+`; `buy_band_at`): the device asks a birth month and year at the first
  Buy and posts only the band (core's `buyBandOf`: the birth month counts as not yet complete, so 16 starts on the 1st of the month
  after the 16th-birthday month, 18 likewise, and a truthful answer never lets a 15-year-old buy; the review's M1) to
  **`POST /api/buy/band`** {band} (this site's page, JSON; answers the new BuyStatus; not a band: 400 "Answer the question."; refused:
  409 with why, "You've answered this already." when it isn't due). Taken only when due (`askBand`): the first as given; asked
  again (under 18, 6 calendar months on) at most one band up, a lower answer as given (`bandAfter`); each answer restarts the 6
  months. Not asked of an account that couldn't buy anyway (a guest, paused, closed, held, abroad). Two answers at once store one.
  Never a birth date. What was picked is asked back first ("You picked March 2016. Is that right?", Dec 24); under the age for an account,
  Yes closes the account instead ([accounts.md](accounts.md), "The age"), and its Reopen clears the answer.
- **The buying month** (core's `buyMonthStart`): the 1st at `XP.dayStartUtcHour` UTC (08:00: midnight Pacific standard time; 1 am in
  summer, 10 pm the evening before in Hawaii), turning with the XP day; never the device's clock, and no time zone is stored. The terms
  say so ("each month, which starts at 8:00 UTC on the 1st", Dec 3; they said "calendar month" before). **What
  counts:** each checkout made in the month (by when it was made), at its price before tax, paid or pending (one paid but not yet
  credited counts) less `refunded_cents` (before tax too: what refunds returned of the price), each checkout never below 0 (so no slip
  in that convention frees more than a price; the review's M2); never `expired`, `unclaimed`, or the checkout still open (a new Buy
  replaces it).
- **One open checkout at a time** (every account): open = pending and made less than `checkoutMinutes` (30) ago. A new Buy replaces
  it: a Buy closes each pending one at Stripe first (`pendingCheckouts`; one paid meanwhile is credited), then here (`expireCheckout`: pending → `expired`), then makes the new
  one. One that was paid (closing finds it, or the app's `after` names it): "Your last payment went through…", no other page, and the next Pay is a new Buy (Dec 23). `after` is kept in the page's memory, so a page loaded afresh doesn't send it: a payment credited by then shows in the coin count alone. Two Buys at once: the second is refused ("Another checkout is open. Finish it, or try again in a moment.").
- **A checkout** (`recordCheckout(sql, user, pack, session, now, country)`, PR 8 calls it once Stripe has made the session, with the
  request's country): a pending row with the pack's coins and price as they are then, and its ledger reference; only by the rule
  (`checkoutLine`: the pack's line, or "Before you buy coins: when were you born?" while the band question is due) and with no other
  checkout of the account's open. Its INSERT holds the rule's stored parts too (signed in, not closed, not held, a band that may buy,
  the 16-17 cap with this price, no checkout open), so a paid checkout or a hold landing between the read and the write can't slip past;
  a refusal answers its line (PR 8 then expires the session it made). The same session again changes nothing and answers the pack as
  stored while it's pending; one paid or expired since is refused ("That checkout has ended. Try again.": a retry never sends the
  player to a session that has ended; the review's n4); another pack for it is refused ("That checkout is for another coin pack.").
  `recordCheckout`'s `paused` argument is required (startCheckout passes `isPaused(env, "payments")`; `buyStatus` and `answerBand` take it too).
- **Credit once** (`creditPurchase`, from the webhook, the return check and the sweep): a paid session credits its row's coins (never the session's word)
  to its row's account (our row maps the session to its buyer; the session carries no account) in one op `pay:<ref>`, reason
  `purchase`: coins +N and purchase +N, the row marked paid (when, the tax, the payment intent, the card's country) in the same batch.
  A second call, or several at once, pay nothing more. Nothing at all for a session never recorded, not paid, not in USD, at another
  price, or a row no longer pending (one marked expired but paid anyway is recorded `unclaimed`, as is a card from outside
  `PAYMENTS.buyers.countries` or with no country: PR 8). Every `unclaimed` row is refunded at once in full, price and tax
  (`refundUnclaimed`: kind `unclaimed`, no count toward the hold).
- **Paid with no account to credit** (deleted since the checkout, or a guest's; the review's m1; closed since, PR 6): no coins, but the
  payment is recorded on the row in one guarded UPDATE (only while pending or expired): `payment_intent`, `card_country`, `tax_cents`, `paid_at`,
  status **`unclaimed`**, `remaining` 0. The credit answers `gone`, `guest` or `closed` (its op's statement checks closed too); the
  row's status says what's to do (`unclaimed`: refund it; `paid`: credited before the account went). A hold started since doesn't stop
  a credit (it stops new checkouts).
- **A hold** (the quiet flag, the design's section 3): `holdCount` (a statement in a refund's, a support refund's and a chargeback's
  batch, guarded by their op; item returns don't count) adds 1 to `refund_count`; the 3rd (`PAYMENTS.hold.after`) sets `hold_until` 90 days on (`days`), each after
  starts them again, never shortening a later end. Held until the moment before `hold_until`. While held, buying stops and the player's
  Refund is greyed (PR 9; support's email path still refunds), and the account can't trade (Dec 23: checked at the offer, at each confirmation
  and as the trade settles; `heldTradesOff` ends its open trades with the hold: [shop.md](shop.md)); earning and spending work. **`POST /api/buy/tap`** (`heldTap`; this site's page only): a greyed Buy tapped while held adds 1 to
  `held_taps`, at most one a minute an account (`tapGapMs`, in each Worker instance's memory as the API's limits), never when not held
  (nor closed, nor a guest's row: its statement checks all three); answers {counted}.
- **Spending: earned coins first** (`applySpend`, every coin spend: the coin shop's `buyItem` and, since Dec 3, the Crate Key's `buyKey`; since Dec 17 the Forge's `buyForge`, behind `TRACKERS.enabled`: [scoresheets.md](scoresheets.md)), then the oldest purchase's
  `remaining`, then the next (core's `spendPlan`), all in the spend's own op (`spendLegs`: coins −price, purchase −take per draw). Its
  guard: drawing on no purchase, the coins are there and earned covers the price; drawing on purchases, the coins and earned are both
  as read (so bought is too) and each purchase drawn on holds what was read. A change meanwhile (a grant, a spend, a refund, a
  give-back to an older purchase) refuses it; it's planned again from a fresh read, once; refused again, "That didn't go through. Try
  again." and nothing is charged. `leg.coins` refuses a negative amount, so no spend can skip this. A spend draws on as many
  purchases as its price needs: the guard binds the draws as one JSON list (`json_each`), 7 values however many (D1 allows 100 a
  statement; Dec 6, the audit's item 8: past `PAYMENTS.maxDraws`, 20, spendPlan threw, and that cap is gone).
- **Refundable** (`refundable`; core's `refundableCoins`): the `remaining` of purchases paid less than `PAYMENTS.refundDays` (14) days
  of 24 hours ago, never more than the coins, never below 0; with those purchases listed (each one's own `remaining`), both from one
  read. For the profile's "Refundable N" (PR 7); each Refund button's own amount is core's `refundOffer` (PR 9). While the account is
  held, `purchaseList` answers 0 (every Refund is then greyed, so the profile's line, Purchases' line and Delete account's offer never
  point to a greyed button; the hold as its rows read it).
- **The counts and a balance below zero follow the person** (Dec 3, the money review's issue 4; the balance Dec 23,
  [2026-12-23-money-fixes.md](../decisions/2026-12-23-money-fixes.md)): Delete account keeps the account's refunds and chargebacks
  counted, its hold's end and what it owes by its hashed email and Google id (`payment_counts`), and the next sign-in with either takes them back, so
  deleting and signing in again is still held, still below zero (once: the op `debt:<debt_id>`), and the next chargeback is still the 2nd. The terms say so; the privacy policy's
  Purchases item says what's kept and for how long.
- **Deleting an account:** purchase and refund rows stay as the shared `deleted` account's (sales records, for tax; a later dispute
  still finds its row by its session or payment intent): their unspent coins closed in the ledger with every balance (`remaining` 0),
  then each purchase's `ref` set to NULL and its `paid_at` and `created_at` cut to their day (its credit legs follow its checkout's
  exact time within minutes, and support finds a kept row by its order number: PR 7's delta review D1), and each refund given a new
  random op id (`deleted:<hex>`), its comment erased and its `created_at` cut to its day (a refund still `pending` keeps its exact time, which its retry needs, until it's sent: Dec 23, `SETTLED_DAY`; an exact time is its ledger op's: delta
  review D1; as deleting does to results). So a kept row has no id and only the day: none can be joined to the ledger by id or time (tested: `purchases.test.ts`,
  "lead to no ledger row"). What's left: the day and the pack can still single out a buyer on a day with one sale of that pack, as a
  kept result's day can (the director and Eric may want more: see Open items). The users columns go with the account. The delete
  confirmation first offers the refundable coins back (PR 9: how many, and Open Purchases; read as Settings opens, so nothing moves).
- **Download my data** has every purchase (pending too; with its `ref`, so it matches the download's ledger changes) and refund (store
  `purchases`), and the users columns in `account`.

## The data

| Table / columns | What | Kept |
| --- | --- | --- |
| `purchases` (session_id PK, ref UNIQUE, user_id, pack, coins, remaining, cents, tax_cents, payment_intent, card_country, status, refunded_cents, created_at, paid_at) | One row per Checkout Session: pending, then paid or unclaimed (expired, refunded, part_refunded, disputed later). `ref` the ledger reference (NULL once the account goes). `remaining` 0 to `coins` (CHECK) | With the account; as `deleted`'s once the account goes, without `ref`, until `PAYMENTS.salesKeepYears` (7) years after the sale (`eraseOldSales`, Dec 3) |
| `refunds` (op_id PK, session_id, user_id, kind, cents, coins, stripe_ref, status, comment, created_at, counted, hold_before, hold_after, stopped) | Each refund or take-back (kind `coins`: the player's; `claim`: support's; `chargeback`; `dashboard`: made in Stripe's Dashboard, once by `stripe_ref` (a UNIQUE index for that kind); `unclaimed`: a payment we never credited, refunded at once; both PR 8), keyed by its ledger op (`refund:<ref>`, `claim:<ref>`, `chargeback:<ref>`; `deleted:<hex>` for a kept sale's); `cents` before tax; `coins` taken back; `status` pending → sent, or `void` when its purchase was disputed first (Dec 3; `stopped` = 1 then, Dec 25: the undo owes it again) or the whole payment went back by hand (a chargeback: lost, or `won` once undone); a chargeback's `counted`, `hold_before` and `hold_after` (Dec 25, NULL before): whether it counted, and the hold's end on each side of it, for its undo; `stripe_ref` Stripe's refund or dispute id; `comment` the refund message's text, `PAYMENTS.commentMax` at most | With the account; once it goes, without the comment and under a random op id and without the hold's times, until `PAYMENTS.salesKeepYears` (7) years after it (`eraseOldSales`) |
| `payments_log` (id, at, by, user_id, action, detail, op_id UNIQUE, reason) | The admins' actions on an account's payments (PR 10): who (`admin:<email>`, or `schedule` for a closed account's erase after 90 days), when, the account, what (refund everything, refund in full, lift hold, reopen, download, erase, reverse trade, undo chargeback, take coins) and what it did (amounts, an order number, the hold's or the closing's day; never a ledger ref, an op id or a time of day); only when it changed something. `reason` (Dec 17, a column added by `PURCHASES_COLUMNS`): the admin's own words for why (a trade's reversal, a chargeback's undo, coins taken), for admins alone, never in a download; NULL for the rest. `op_id`: a row written in a refund's batch, to say at the end what it did; Refund everything's counted row holds `claimall:<ref>` (its count's key), one that didn't count `claimall:<ref>:<nonce>` | For good (as `deleted`'s, with only the day, no `op_id` and no `reason`, once the account goes, or when it went before the row's batch) |
| `users`: buy_band, buy_band_at, refund_count, hold_until, chargebacks, closed_at, closed_reason, held_taps, chargeback_seen | The age band answered at the first Buy and when (PR 6 sets them); refunds and chargebacks counted and the hold's end (`holdCount`, PR 9 calls it); closed and why (PR 9: "chargebacks"; index `users_closed` on (closed_at, id) where closed, Dec 2); Buy taps while held (PR 6); the chargebacks the one-time message was shown for (PR 9) | With the account (a closed one's: `PAYMENTS.closed.keepDays` days, then erased) |
| `payment_counts` (kind, hash, refund_count, chargebacks, hold_until, at, debt, debt_id; PK (kind, hash)) | A deleted account's refunds and chargebacks counted, its hold's end and its coins below zero (`debt`, with `debt_id` shared by its two rows; Dec 23, columns added by `PURCHASES_COLUMNS`), by its hashed email and Google id (Dec 3, `countRows` in Delete account's batch, only when there's something to keep); the next sign-in with either takes them back onto its account (the larger of each, the later hold; its chargeback message counted as seen) and deletes them (`restoreCounts`, accounts.ts `signIn`) | `PAYMENTS.closed.barYears` (7) years from `at` (the schedule's `eraseClosed` deletes older rows; `restoreCounts` ignores them) |
| `closed_identities` (kind, hash, at; PK (kind, hash)) | A closed account's email and Google id, hashed as fair play's (`identityHashes`), written by the closing chargeback and again by its erase, deleted by a Reopen (Dec 2): no account, no address; `at` the latest write | `PAYMENTS.closed.barYears` (7) years from `at` (the schedule's `eraseClosed` deletes older rows; `closedBefore` ignores them) |

## Code

| What | Where |
| --- | --- |
| The rules, pure: packs, `spendPlan`, `refundableCoins`, `inRefundWindow`, `boughtOf`; refunds: `refundOffer`, `taxBack`, `cleanComment`, `REFUND_LINES`, `returnsLeftLine`; who may buy: `buyAnswer`, `checkoutLine`, `BUY_LINES`, `capLine`, the bands (`buyBandOf`, `bandDue`, `bandAfter`), `buyMonthStart` | `packages/core/src/payments.ts` |
| Refunds and returns: `refundCoins`, `refundComment`, `SendRefund`/`standInRefund` (the money seam; the routes pass stripe.ts `refundSender`), `refundUnclaimed`, `dashboardRefund`, `stuckRefunds`, `itemReturns`, `returnItem`, `itemReturned`, `shopOpId`, `chargeback`, `undoPlan`, `undoChargeback`, `chargebackNoticeSeen`, `closedSignIn`, `claimRefund`; the tables and columns (`PURCHASES_SCHEMA`, `PURCHASES_COLUMNS`), `buyRefusal`, who may buy (`buyStatus`, `closedBefore`, `closed_identities`, `answerBand`, `heldTap`, `holdCount`, `openCheckouts`, `expireCheckout`), `recordCheckout`, `creditPurchase`, `coinState`, `coinSplit`, `spendGuard`, `applySpend`, `refundable`, the download and the refunds' erase | `packages/server/src/purchases.ts` |
| The coin pop-up, the heads-up, the band question, the stand-in checkout, Purchases (its Refunds, the refund message, item returns), the chargeback message, the profile's line | `packages/app/src/screens/Coins.tsx`, `packages/app/src/payments.ts` (the words, `packRows`, `packTap`, `checkout`) |
| The heads-up's flag, `purchaseList`, `orderNumber`, `findOrder` (support's lookup), `fakeCheckout` (the e2e's stand-in, TEST_SWITCHES and no key), `firstPurchase`, `pendingCheckouts`, `stalePending` | `packages/server/src/purchases.ts` |
| Stripe's calls: the client (`stripeClient`, `formBody`, `StripeError`), the session (`createCheckout`, `readSession`, `expireSession`, `paidSession`, `taxOn`, `checkoutKey`), refunds (`stripeRefunds`, `refundSender`), disputes asked for (`disputeAsker`, `disputeStatus`), the webhook's signature (`verifySignature`) | `packages/server/src/stripe.ts` |
| The flows: who sells (`salesFor`, `checkoutKind`, `testMode`), `startCheckout`, `applySession`, `returnCheck`, `sweepCheckouts`, `handleStripeWebhook` | `packages/server/src/checkout.ts` (routes: api.ts `/api/buy/checkout`, `/api/buy/paid`; index.ts `/api/stripe/webhook` and the schedule's sweep) |
| `GET /api/buy` (with `headsUp`), `POST /api/buy/heads-up`, `GET /api/buy/purchases`, `POST /api/buy/fake`, `POST /api/buy/band`, `POST /api/buy/tap`, `POST /api/buy/refund`, `/api/buy/refund/comment`, `/api/buy/return`, `/api/buy/notice`, a closed account's sign-in refused (and `countryOf`, the request's country; the pause, `isPaused(env, "payments")`) | `packages/server/src/api.ts` |
| `PAUSE_PAYMENTS` (the part `payments`, its line) | `packages/core/src/pauses.ts`, read by `packages/server/src/kill-switches.ts` |
| The `purchase` kind: `leg.purchase`, `spendLegs`, `takeBackLegs` (a refund's or chargeback's coins), `leg.shopItemOut` (an item return), `HOLDINGS` and the erase | `packages/server/src/ledger.ts` |
| Support's refund by order number (`POST /api/admin/payments/refund`; logged through `refundOrder`) | `packages/server/src/ops-admin.ts` |
| The admins' Payments tab (`/admin/payments`): the lists, `findAccount`, `refundAll`, `refundOrder`, `liftHold`, `reopen`, `reopenRefusal`, Download and Erase (`dataActions`, `dataRefusal`, `adminDownload`, `eraseAccount`; fair play's case page shows `dataActions` too: admin.ts), the log; an account's Trades and a trade's page with Reverse (Dec 17: `tradeRows`, `tradePage`; the rule and the move in `trade-reversal.ts`, [shop.md](shop.md) "Reversing a trade") | `packages/server/src/payments-admin.ts` (Refund everything's rule: purchases.ts `refundEverything`, `claimable`, `claimPurchase`) |
| A closed account erased after its 90 days (`eraseClosed`), and an erase by someone other than the player (`EraseBy`, `deleteAccount`'s `erasedBy`) | `packages/server/src/account-data.ts`; the Worker's schedule: `index.ts` `scheduled` |
| A closed account seen as a deleted one: the profile (`publicProfile`), friends (`friendsState`, `friendsOnline`, `target`, `searchSql`), the ladders (`LEFT_OUT`), 1 v 1 games (`rankedSummary`, `rankedDownload`) | `accounts.ts`, `friends.ts`, `ranked-schema.ts`, `ranked.ts` |
| The admin pages' tab bar and the forms' confirm (`adminPage`'s `tab`, `ADMIN_TABS`, `data-confirm`) | `packages/server/src/admin.ts` |
| The delete confirmation's refundable offer | `packages/app/src/components/AccountData.tsx` |
| The coin shop's spend: catalog items (`buyItem`), the Crate Key (`buyKey`, `POST /api/shop/key`, Dec 3), crates and the bundle (`buyShopCrates`, `POST /api/shop/crate`, Dec 13) | `packages/server/src/accounts.ts` |
| The Forge (Dec 17, scoresheets: a random tier, stored with the buy; a copy it's used on waits `TRACKERS.forgedTradeDays` to trade) | `packages/server/src/scoresheets.ts` (`buyForge`, `POST /api/shop/forge`) |
| The download's store and deleting | `packages/server/src/account-data.ts` (store `purchases`; the ledger's store keeps the purchase rows) |

## Settings

`PAYMENTS` in `packages/core/src/settings.ts`: `packs` (id, coins, cents), `currency`, `live` (false: packs not on sale; the server's
switch since Dec 3, and the Handbook's line; PR 12 turns it on), `refundDays`, `commentMax`; `buyers`
(`minAge` 16, `adultAge` 18, `minorCapCents` 5000, `askAgainMonths` 6, `countries` US and CA, `checkoutMinutes` 31: the Stripe session's expiry); `hold` (`after` 3,
`days` 90, `tapGapMs` 60 000); `closed` (`keepDays` 90: Reopen's window, then erased; `erasePerRun` 5: the schedule's erases a run; `barYears` 7: how long a closed account's hashed email and Google id stop a new account buying); `admin` (`pageRows` 25: the Payments tab's lists); `screen` (`coinsPerGame` 35, `gamesPerHour` 4: the packs' "or about N games of play"). The month turns with `XP.dayStartUtcHour`.

## Tests

- `packages/core/test/payments.test.ts`: the packs, earned first then the oldest (ties by id, earned below 0), 30 draws, the
  refundable window and cap; who may buy: the band's edges, the birth month not yet complete (15 years 11 months, 16 by month still
  under 16, 16 years 1 month, 17 years 11 months, 18 by month still 16-17, 18 years 1 month, the year's turn), asked again only under
  18 after 6 months, up one band at most, the month's turn (08:00 UTC, the year's too), every line the design's, the refusals' order
  (paused right after a guest; no band asked when something else refuses), the hold's end, the $50 cap to the cent per pack; not on sale first (Dec 3).
- `packages/server/test/who-buys.test.ts`, "PAYMENTS.live is the server's switch" (Dec 3, the money review's probe 2): off, every Buy's
  line before any other, no band asked or stored, no checkout, a session paid before still credited; `salesOpen` (`SALES_TEST` opens it,
  `TEST_SWITCHES` alone doesn't); the API with and without `TEST_SWITCHES`. `coin-screen.test.ts`: the stand-in refused while off.
- `packages/server/test/who-buys.test.ts`: the band asked once, stored, guarded (two at once), never asked of a guest, held, closed or
  abroad account; under 16 and the country (no checkout, nothing written); the $50 month's edge (exactly $50, a cent over, a refund
  freeing what it returned), the statement's own cap (a paid checkout landing between the read and the write), the month's turn, what
  counts (pending, paid, refunded, part refunded, disputed, at the price before tax; a refund recorded with its tax frees no more
  than its price; not expired, unclaimed, last month's or the one still open); the quiet
  flag's count (the 3rd starts 90 days, each after restarts, never shortened, three at once count three), held until its end, a hold
  landing between the read and the write; held taps (once a minute, never unheld; not counted closed, as a guest's row, or with the
  hold lifted between the read and the statement); closed (no checkout; a payment begun before kept unclaimed, its op refusing too);
  one open checkout (30 minutes, expired, paid, two at once, a replay of one ended refused); the checkout's statement against a
  change between its reads and its INSERT (closed, deleted, signed out of its identity, the band lowered or gone; each guard's
  removal fails its own test: checked by hand, Nov 26); paused (no checkout, no band, a paid session still credited); the API
  (guest, no country, paused, the band from this site as JSON only, 400 for no band, 409 once answered, held taps from this site).
- `packages/server/test/stripe.test.ts` (PR 8; a fake Stripe answering recorded Stripe-shaped payloads, events signed as Stripe signs them):
  the signature (good, bad, old, a replay, several v1); the route (400, 503 without its secret, the other mode ignored); what a session
  sends (nothing naming the ledger or the buyer; the key; 31 minutes; tax only when on); refused before Stripe (paused, a changed price,
  the rule); a retry, a new Buy closing the open one, one paid meanwhile credited, a hold landing meanwhile; credit once (two webhooks and
  a return check at once), the return check without the webhook and only for the owner; a wrong currency or amount (refunded whole); a
  card from abroad refunded at once; the sweep; refunds' call shape and never twice; Dashboard refunds, and one sent by hand for a pending
  or failed refund of ours settling it (the webhook, and the retry posting nothing); a dispute; the admin-only gate through the API.
- `e2e/stripe-window.spec.ts` (Dec 30; Stripe stood in by `e2e/stripe-form.ts`): the window, closed, reloaded, offline, two tabs, a search under it, the fitted frame, Stripe's page instead.
- `packages/server/test/money-stories.test.ts` (Dec 24): all of it as random stories beside a small model, one step at a time and at once with failing calls;
  `STORY_SEEDS=2000 STORY_FROM=1` runs more ([2026-12-24-money-and-trade-stories.md](../decisions/2026-12-24-money-and-trade-stories.md)).
- `packages/server/test/purchases.test.ts`: the migration on a copy of the schema from before (`test/fixtures/schema-2026-11-26.json`),
  the checkout (never a guest's; the stored pack), the credit (once, at once, every refusal; a guest's kept as unclaimed), earned first
  across several purchases, the guarded races (a spend meanwhile, coins earned meanwhile, a give-back to an older purchase meanwhile,
  refused twice, refused with the coins unchanged and not retried, a credit with the account deleted or the checkout expired
  meanwhile), 500 draws under D1's 100 values, a spend on 25 purchases and a stale draw refused, the database's CHECK, refundable, the download and deleting (a deleted buyer's
  kept rows lead to no ledger row; paid after deleting: unclaimed), the reconciliation and the backfill covering
  the kind.
- `packages/server/test/coin-screen.test.ts` (PR 7): the heads-up's flag (from this site only; a guest's too where sign-in isn't set up,
  refused where it is), the stand-in checkout (404 without TEST_SWITCHES; the rule's refusals, the cap; `first`), the Purchases list (newest
  first, its order numbers from the sessions and never the refs, another account's never in it, refundable for 14 days, unpaid checkouts
  left out), `findOrder` (typed any way; after the account is deleted). `packages/app/test/coin-screen.test.ts`: each pack's tap from the
  server's answer, the server's packs drawn (`packRows`), held taps once a minute, the words (Eric's, word for word) and numbers.
  `e2e/landing.spec.ts`, the guest where sign-in is set up: the profile's coin line and Settings → Purchases greyed, each opening the
  sign-up prompt. `e2e/profile.spec.ts`, "buying coins": the server's packs and prices (in the checkout too, a dropped pack greyed), the
  line's "…" when its read fails, the heads-up
  until ticked (after a reload too), the band, the stand-in checkout, the pop-up once, packs greyed per line in the same box, the
  profile's line and Purchases.
- `packages/server/test/refunds.test.ts` (PR 9): a pack untouched (the money by the session, never the ref; once), earned first (the
  unspent part, in proportion; items stay), the 14 days' edge, spent, another account's order and a made-up one, two refunds at once,
  the money failing (pending), the 3rd refund's hold (Refund greyed and refused while held, support's path still refunds, back after it; a hold starting
  mid-refund); a spend and an item return landing between a refund's read and its write; a dispute on a purchase refunded in full (not
  counted); support's route and its log line; a closed account's late session refused; the comment (once, empty, too long, another's,
  erased with the account); item returns (back into the purchase, refundable again; as earned; a refunded purchase's share as earned; the
  3rd refused, two at once; bought again; free, a starter, not owned); chargebacks (below zero, once, the message once, earned pays it
  back; after a part refund; the 2nd closes; a deleted account's); the email path (any age, typed any way, after a part refund, a deleted
  account's); the API (origin, JSON, a guest, the lines). `ban-sign-in.test.ts`, "a closed account can't sign in": by email and Google,
  through the whole Worker. `packages/core/test/payments.test.ts`, "refunds": `refundOffer`, `taxBack`, `cleanComment`, the returns' line.
  `packages/app/test/coin-screen.test.ts`: Eric's words word for word. `e2e/profile.spec.ts`, "refunds (payments PR 9)", phone and
  computer: the Refund, its confirmation (Cancel), the message (Submit greyed until text, the thanks, the box's height), the row greyed
  with its reason, every row one height (refundable, past 14 days, refunded, held) at the project's width and at 320 px, each moment the
  app's own card with its buttons in the app's font and no text shadow, the returns' section, Escape, the held line (and Refundable 0).
- `packages/app/test/handbook.test.ts`, "buying coins" (PR 11): the prices table against `PAYMENTS.packs`, the key's price, "not on sale
  yet" only while `live` is off; the refund policy's numbers with changed settings; the terms' and the privacy policy's words with
  `PAYMENTS` changed and the sections rendered again; Contact; /refunds, /prices and /contact. `e2e/handbook.spec.ts`: they land on their
  sections, and the terms' "refund policy" link jumps there.
- `packages/server/test/payments-admin.test.ts` (PR 10): Refund everything (every purchase in full after 40 days, spent coins too, the
  wallet below zero by what was spent, items kept, the money once each, one count, the log row; two presses at once and a second press:
  each purchase once, one count; the 3rd count starting the hold, a charged-back purchase left, a deleted account refused; the review's
  probe: a press that starts inside another's first money step refunds the rest, counts nothing more and says so, each press's row naming
  its admin, and a purchase paid since counts again; a request cut off in its money step: its row (the admin, "Started …") is there, and a
  retry doesn't count again; Refund in full's row "pending" before the money, then "sent"; the delta review's probes: a retry after a
  cut-off with a purchase paid and refunded in between doesn't count again, and one paid just after a press read what to refund counts
  with the press that refunds it; an account deleted between a press's read and its first refund (both actions): the money goes back, the
  rows are the deleted account's with only the day and no `op_id`, and nothing counts);
  Lift hold (buying back, the count kept and a new hold from the next refund, once, two at once, the log row); Reopen (day 89 signs in again,
  day 90 (the write's own guard) and 91 refused and still closed, once, the log row with the closing's day); the page (Not found for a player, no session or the reviewer's token; a
  player's POST and another origin change nothing; the tab bar on both pages; the lists newest first and paged; chargebacks' 1st, 2nd and
  "not counted"; holds and closures, the reopen window to the minute; Find every way, a deleted account's sale alone, its Refund in full's
  confirm without the hold; each action asked first, greyed with why; Refund in full only for that account; an unknown action); support's
  JSON route logs too; the download (what and when, no admin) and deleting (Lift hold's, Reopen's and Refund everything's rows kept as
  `deleted`'s, the day only, in their details too, and no `op_id`). `e2e/fairplay.spec.ts`, "the admins' Payments tab" (computer): the tab from Fair play, Find,
  greyed Lift hold and Reopen with why, Refund everything cancelled then accepted, the note, greyed after, the log and the lists.
- `packages/server/test/dispute-won.test.ts` (Dec 25): Undo chargeback (once, the hold, the closing, refunds before and during it, two and
  three undone in any order, deleted accounts, a change or a refund by hand mid-press), Take coins and the page. The webhook after an undo, and a stopped refund sent by hand or failed: `stripe.test.ts`; both story tests undo disputes won.
- `packages/server/test/closed-accounts.test.ts` (Dec 2): the erase after 90 days (the moment before kept and Reopen still working; day 90
  to the millisecond erased, Reopen refused; nothing anywhere names the account; the sales rows the deleted account's; the log row the
  schedule's with only its day; again: nothing), the same rows gone as a twin's Delete account, two runs at once erase once, a Reopen
  landing between the run's read and its batch refuses it, banned too (fair play's file kept, its log naming the schedule; a ban landing
  mid-erase read again), `erasePerRun` a run oldest first, and wired into the Worker's schedule; Download and Erase (shown beside Reopen on
  every account, greyed with why for an open or deleted one, each confirm's words; the file as the player's own, logged; an open account
  refused; Erase of a closed account and again; a banned one from fair play's case page, its file kept, back to the case, greyed after;
  refused when reopened meanwhile; a player's POST and another site's); others see a closed account as a deleted one (profile, friends'
  lists, requests, invites, blocks, online, the search, a request, invite and block refused, the ladder and its count, 1 v 1 games and the
  download's, a Tower party copy's mates, the profile's "Top N%", all matching a deleted twin; the friends part of the others' downloads
  without its name; and back after a Reopen). The review fixes (Dec 2): erases that keep failing passed over, marked and counted; a lost
  answer still forgotten by the live hub; an admin's Erase refused twice answers why instead of an error page; its note without the name.
  A closed account's email can't buy again (Dec 2): the schedule's erase keeps only the hash and when; the same address another way (Gmail's
  dots, a +tag, capitals) gets the hold's line, no band question and no checkout, and its download says so; another email buys; gone after
  `barYears`; an admin's Erase keeps the Google id too; an open account's Delete account keeps nothing; barred from the closing (a +tag or dotted spelling can't buy during the 90 days) and free
  again after a Reopen; `recordCheckout`'s statement refuses a barred account by itself (the reads before it blinded). Each guard's removal fails its test (checked by hand, Dec 2). `alerts.test.ts`: the digest's line for marked accounts.
  `e2e/public-profile.spec.ts`, "a tap on another player's name…": a closed player's page answers 404 and shows "No such player.".
- `ledger.test.ts` (the static guard: no file but ledger.ts writes a balance table, except the writes it lists, purchases.ts's six:
  the pending row, the payment and its status, a pending checkout marked expired, and a refund's, a support refund's and a chargeback's
  status (PR 9; their `remaining` moves only through `takeBackLegs`)), `account-data.test.ts` (the columns pinned), `shop-buy.test.ts` (the coin shop
  through the spend; the Crate Key's buy since Dec 3).

## Rules for this area

- Every coin spend goes through `applySpend` (never `leg.coins` with a negative amount: it throws). Coins taken back (a refund, a support
  refund, a chargeback) go through `takeBackLegs`, with the purchase's `remaining` in the same op. A refund leaves a purchase with no
  unspent coins, so a purchase is refunded once and no small remainders build up (delta review D3).
- Nothing sent to Stripe for a refund names the ledger: the seam gets the session, the payment intent, the amount and the key
  `<session>:<kind>`.
- Coins are credited from our row, never from what the browser or the redirect says; the credit's op is keyed by the purchase's ref.
- **Nothing in the ledger names Stripe, and nothing sent to Stripe names the ledger** (the review's M1; the director's call, Nov 26):
  no session id, payment intent or refund id as an asset, source or op id; no ledger id (or an op id that holds one) as
  `client_reference_id`, metadata or an idempotency key. Deleting drops every key a kept row could join on (`ref`, a refund's op id).
- A guest never buys. Money and stored data: the full lane, with an independent review.
- **Who may buy is one rule, core's `buyAnswer`:** the coin screen renders `GET /api/buy` as it is (no rule of its own), and every new
  way to start a checkout goes through `recordCheckout` (its statement holds the stored parts). A new refusal gets its line in
  `BUY_LINES`, its place in the order, and the same check in the checkout's statement if it's stored.
- No age is asked of an account that couldn't buy anyway, and only the band is stored, never a birth date.
- An admin's action is logged in the batch of the change it records, before any money is sent, and its detail gives days, never a time
  of day (a kept row keeps only its day: PR 10's review, findings 2 and 3).

## Open items

- **Closed Dec 3: solo play paid on a made-up game (the money review's issue 1).** Since Dec 3 a solo result and a solo boss finish pay
  only on a record the server replays, and a solo boss token waits for 5 minutes of the server's clock
  ([2026-12-03-solo-check-tied.md](../decisions/2026-12-03-solo-check-tied.md),
  [2026-12-03-solo-check-delta.md](../decisions/2026-12-03-solo-check-delta.md),
  [2026-12-03-solo-token-clock.md](../decisions/2026-12-03-solo-token-clock.md)), but any record that passes can be sent again, whether
  a chess program made it up (the tests' own `solo-games.ts` makes one) or it was recorded from a real game. Eric chose option 2 the same
  day: **a game whose pay rests on one device's word pays no coins or boss tokens, and its level rewards wait** for the next game that
  earns full coins (`SOLO_PAY`; since Dec 5 it pays up to 30 coins a day, all these games together, by their minutes and never boosted:
  [2026-12-05-solo-coins-small.md](../decisions/2026-12-05-solo-coins-small.md); [2026-12-03-solo-pays-little.md](../decisions/2026-12-03-solo-pays-little.md); accounts.md, "Play coins" and
  "The daily reward and level rewards"). That covers every result the device reports, a Boss Battle party's room, a Battle Tower party's floor and the Hidden
  Boss's room (Dec 4, until our server plays their bosses: [2026-12-04-audit-party-pay.md](../decisions/2026-12-04-audit-party-pay.md)) and
  a boss raid on your own. What's left a script can farm on a device a day: XP under the solo caps (about 1,650 to 1,900), the daily reward's crate (a new account's first with its key), the
  quests (Boss Hunter's crate when dealt, the weekly's crate and key once a week) and levels that pay only as room games are played,
  2 a game beside the game's own (about 1.65 a device day at the solo caps, so a room game per 1.2 device days cashes them all). The money review's probe 1 is now a passing test (`server/test/rewards.test.ts`). Next (the design
  `notes/design-solo-pay-server-bosses.md` on `claude/director-notes`, PRs 2 to 7): the Battle Tower and the Hidden Boss played on our
  server, which then pay by online rules with prizes.
- **Before purchases open (PR 11's list; the decision of Dec 2):** turn on Stripe's email receipts (the provinces' copy of the sale; Eric's
  Stripe setup, PR 8); Cloudflare Access bypasses for /refunds, /prices and /contact (the design's 12.3). No Quebec French and no postal
  address or phone in Contact before launch (Eric, Dec 2: [2026-12-02-canada-later.md](../decisions/2026-12-02-canada-later.md)). PR 12 turns `PAYMENTS.live` on, which opens buying (the server's switch since Dec 3).
  Random items: the four changes are in (Dec 24); two checks are left for right before the switch, and Stripe's description is Eric's ([random-items-rules.md](../../reports/random-items-rules.md), "Still open before sales").
  **Done Dec 3:** a deleted account's kept sales records (purchases, refunds, the admins' log rows) are erased `PAYMENTS.salesKeepYears`
  (7) years after each sale by the Worker's schedule (`eraseOldSales`, at most `salesErasePerRun` of each a run); the privacy policy says
  "7 years from each sale".

- **Done in PR 7 (kept for reference):** render `GET /api/buy` as it is: each pack's `line` greyed (a tap shows it; while `held`, a tap also
  posts `/api/buy/tap`, at most once a minute), `askBand` asks the band question first (a birth month and year, worked out with core's
  `buyBandOf`, only the band posted to `/api/buy/band`; its heading `BUY_LINES.band` or the screen's own), `leftCents` for 16-17.
  The pause comes in the answer (`line`: "Buying is paused for a moment."); `/api/status` lists `payments` among the parts resting too.
  The country is Cloudflare's (`request.cf.country`): check that `wrangler dev` (the e2e's server) gives one, else every pack says
  "not sold in your country" there.
- **Left from PR 8 (Stripe; the call: [2026-12-13-stripe-test-mode.md](../decisions/2026-12-13-stripe-test-mode.md)):** `refund.failed` only alerts
  ops (how much to send by hand, or to send nothing when nothing is missing, ours still goes by itself, or the payment is disputed: then what Undo chargeback sends and what's left to send by hand once we win); support does it by hand. A chargeback's row keeps our pre-tax money, never Stripe's `dispute.amount` (with tax), so every
  refunds row's `cents` is before tax. Closing an account or starting a hold doesn't expire its open checkout (one paid then is still
  credited, as the design has it: the hold stops new checkouts). Before players: the webhook endpoint (Eric ticks its events: the audit's list in `reports/payments-audit-2026-12-23.md`, step 5, **and `charge.dispute.updated` and `charge.dispute.funds_withdrawn`**, which say an inquiry became a dispute), its secret and the Access bypass
  (Eric's); then, **while the test key is still in**, the test sales settled: every `cs_test_` purchase refunded (the Payments tab's Refund
  everything for each admin) and none pending, checkout or refund (the live key can't reach them: its API answers 404 and the sweep and
  retry would alert forever); they stay as records, told apart by their `cs_test_` ids. Then the live key, then PR 12.
- **Done in PR 10:** the Payments tab's Refund in full (support's route), Refund everything, Lift hold, and Reopen within the 90 days.
  **Done Dec 2** ([2026-12-02-closed-accounts.md](../decisions/2026-12-02-closed-accounts.md)): a closed account erased once its 90 days
  pass, Download and Erase for a closed or banned account, and others seeing a closed account as a deleted one (all above). Since PR 8 a chargeback that closes an account has the live hub forget it (`forgetAccount`).
- **Done Dec 3** (the money review's issue 4; [2026-12-03-counts-follow-identity.md](../decisions/2026-12-03-counts-follow-identity.md)):
  `refund_count`, `chargebacks` and `hold_until` follow the hashed identity (`payment_counts`, above), so Delete account and signing in
  again doesn't start them over. Done in PR 9: a refund's op id names the purchase by its `ref`; a kept sale's refund or chargeback gets `deleted:<hex>`; partly spent
  purchases stay few (a refund always zeroes `remaining`). PR 8: a Dashboard refund's dedupe on `stripe_ref`.
- **Retention (the director's and Eric's call; touches the privacy page):** after Stripe can no longer open a dispute (up to 120 days),
  give a kept purchase row a random `session_id` and clear `payment_intent`, so nothing on it names the buyer (delta review D1, step 4).
