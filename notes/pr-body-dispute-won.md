# Undo a chargeback the bank decided in our favor, and take coins given by mistake

**Lane: full** (money). A second person reads it. Please add `full-e2e`.

**Undo chargeback** (Payments tab, on a purchase marked disputed). The card and the confirm say what it will do: the coins that go back, the counts, the hold, the closing and the purchase's status. A reason is required, and only admins see it.
- It works only while Stripe says every dispute of the payment is closed and we won. Otherwise it's greyed and says why. The press asks Stripe again.
- It happens once: one batch, guarded by the chargeback's own row going from `lost` to `won`.
- The coins come from what the chargeback recorded. New nullable columns on `refunds` (`counted`, `hold_before`, `hold_after`) keep whether it counted and the hold's end before and after it. Chargebacks can be undone in any order, with refunds between them, and the hold ends the same.
- A refund that the dispute stopped is sent when it's undone. **This sends money**, and the card says so before the press. If support sent it by hand first, the undo sends nothing. A fourth new column, `stopped`, marks such a refund.
- If the bank takes the money back after an undo, that's a new chargeback. The webhook reads the dispute's status from Stripe first, so a late event changes nothing.

**Take coins** (the account's Actions): takes exactly the number typed, or none if the account has fewer.

**Alerts to ops:** "closed won" names the order and the button. A refund that fails, or one made by hand, while the payment is disputed now says what the undo sends and what's left to send by hand if we win. A refund's retry stays pending when Stripe answers with one that has failed since.

**What players see:** no new text, so nothing to translate. An undone purchase shows as paid again. "Download my data" lists the four new fields on each refund.

**Checks changed, old → new**
- `account-data.test.ts`, the pinned `refunds` columns: + `counted hold_before hold_after stopped`.
- `purchases.test.ts`, the download's refund row: + the same four, null.
- `ledger.test.ts`, the write guard: only its explanation. The count stays 9.
- `stripe.test.ts`, a refund that fails during a dispute: + "If the bank closes it in our favor, send its N cents by hand then, unless that's been done since".
- `money-stories.test.ts`: a dispute won only told support → support also undoes it. An undone chargeback's row is left out of the refund checks. The stand-in Stripe forgets a key after 24 hours, as the real one does. Support waits for the undo before Refund in full, and an alert that ends "unless that's been done since" isn't held to an exact amount. Added at the end: never more money back than was paid, never the coins and their money both, and a refund by hand for one of ours is never booked as another.

**New tests:** `dispute-won.test.ts` (19) and 7 in `stripe.test.ts`: a refund by hand before, during and after the undo, one that fails late, two and three chargebacks undone in every order, two admins at once, a retry, a second dispute, an appeal, refunds before and during the dispute, a deleted account, a closed one past 90 days. The money stories passed on 300 random seeds of each kind on the last version, and always run two seeds that catch a refund by hand booked twice.

**Not tested:** a real Stripe dispute (only the stand-in), and the active button in an e2e, as the e2e server has no Stripe key.

Stills: `stills/dispute-won`. Decision: `docs/decisions/2026-12-25-dispute-won.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtfM4C5Ys4Qhk4oSjJ
