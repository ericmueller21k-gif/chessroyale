# The payments audit's fixes: holds and trades, prices, refunds, a balance below zero

**Lane: full** (money and stored data). Reviewed independently, twice; every point is fixed here. Decision: `docs/decisions/2026-12-23-money-fixes.md`.

**What players see**
- A payments hold now covers friend trades. The held player reads "Trading isn't available on this account.", and any open trade ends for both with "This trade has ended."
- Every coin buy (boards, God King effects and the Forge now too) sends the price it showed. If it changed, nothing is charged and the new price shows. A page from before this change is asked to reload.
- A balance below zero carries over to a new account with the same email or Google sign-in, once. The coin window says why: "You spent coins that were refunded or charged back, so your balance is below zero. Earn it back to buy again." The terms and the privacy policy say so too.
- A refund on its way is finished even if the account is deleted. The kept sale has its exact time only until then, as the privacy policy now says.
- Pay, pressed after the browser's Back from Stripe: if that payment went through, the card says "Your last payment went through and your coins were added. To buy another pack, press Pay again." No second payment page opens until that next press. Closing the card before the server answers keeps the player in the shop.
- Buying coins: Back from Stripe frees the buttons, a dropped connection gets a plain line, late coins show by themselves for about five minutes, and a refund pressed again after a lost answer says how it went. An account that can't buy reads why before the heads-up card.
- Purchases says crates, crate keys and random champions can't be returned. The shop's count has its comma below zero. The Weekly Cup rules say "canceled".

**Stored data:** `payment_counts` gains `debt` and `debt_id` (added by `PURCHASES_COLUMNS`; old rows read as no debt). No row is rewritten.

**Changed checks (old → new)**
- `champion-shop.test.ts`: a buy with no price, 200 → 409 "Reload it"; the other champion buys now send `price`.
- `account-data.test.ts`: `payment_counts` columns + `debt`, `debt_id`. `trades.test.ts`: `traderHold` calls + `holdUntil: null`.
- `core/payments.test.ts`, `handbook.test.ts`, `profile.spec.ts`: the new below-zero, returns, terms, privacy and "canceled" words.
- `champion-shop.spec.ts`, `shop.spec.ts`: posts send `price`; coin counts have commas.
- `stripe.test.ts`: "a retried Buy is the same session" → each press closes the open checkout and gets its own page; one found paid, a new checkout → the line and no page. The Stripe key: the same on a retry → a new one each second. The tests' Stripe now refuses a repeated key with other parameters, as Stripe's docs say it does.
- `scheduled-run.test.ts`: the refund made to fail is picked by its purchase, not its op id.
- `profile.spec.ts`, "the coin heads-up": opened as a guest → as an account that can buy, since a guest now reads why not first.
- No guard test of `docs/rules/eric.md` changed.

**New tests:** the hold and trades (5), the price on all seven coin buys, a pending refund and a deleted account (4), the balance that follows (7, with two sign-ins at the same moment), a paid checkout met by a new Buy (4), the same Buy twice within a second, lost answers (4), `paid-watch.test.ts` (4), and e2e: "buying coins when something goes wrong", and a changed price at the board keeper and the Forge.

**Run here:** typecheck; all unit tests of `core`, `server` and `app`; the changed e2e tests, on phone and desktop where they run on both. The whole e2e suite wasn't run here: CI runs it for this PR. No Stripe call was made; one test-mode payment with Back and Pay again is on the launch checklist.

**Every key size** (branch `stills/money-fixes`): [below zero](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/money-fixes/below-zero-every-size.png), [a payment that went through](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/money-fixes/went-through-every-size.png), [Purchases](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/money-fixes/returns-line-every-size.png)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLfTQNGrNzD9inqFk
