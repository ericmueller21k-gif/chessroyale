# Undo a chargeback the bank decided in our favor, and take coins given by mistake

**Lane: full** (money). A second person reads it. Please add `full-e2e`.

**Undo chargeback** (Payments tab, on a purchase marked disputed). The card and the confirm say what it will do: the coins that go back, the counts, the hold, the closing and the purchase's status. A reason is required, and only admins see it.
- It works only while Stripe says every dispute of the payment is closed and we won. Otherwise it's greyed and says why. The press asks Stripe again.
- It happens once: one batch, guarded by the chargeback's own row going from `lost` to `won`.
- The coins come from what the chargeback recorded. New nullable columns on `refunds` (`counted`, `hold_before`, `hold_after`) keep whether it counted and the hold's end before and after it.
- A refund that the dispute stopped is sent when it's undone. **This sends money**, and the card says so before the press.
- If the bank takes the money back after an undo, that's a new chargeback. The webhook reads the dispute's status from Stripe first, so a late event changes nothing.

**Take coins** (the account's Actions): takes exactly the number typed, or none if the account has fewer.

**Alerts to ops:** "closed won" names the order and the button. A refund that fails during a dispute now says how much to send if we win.

**What players see:** no new text, so nothing to translate. An undone purchase shows as paid again. "Download my data" lists the three new fields on each refund.

**Checks changed, old → new**
- `account-data.test.ts`, the pinned `refunds` columns: + `counted hold_before hold_after`.
- `purchases.test.ts`, the download's refund row: + the same three, null.
- `ledger.test.ts`, the write guard: only its explanation. The count stays 9.
- `stripe.test.ts`, a refund that fails during a dispute: + "If the bank closes it in our favor, send its N cents by hand then".
- `money-stories.test.ts`: a dispute won only told support → support also undoes it. An undone chargeback's row is left out of the refund checks.

**New tests:** `dispute-won.test.ts` (15) and 3 in `stripe.test.ts`: two admins at once, a retry, a second dispute, an appeal, refunds before and during the dispute, a deleted account, a closed one past 90 days. Each of the 15 ends with the daily ledger check. The money stories passed on 460 random seeds of each kind.

**Not tested:** a real Stripe dispute (only the stand-in), and the active button in an e2e, as the e2e server has no Stripe key.

Stills: `stills/dispute-won`. Decision: `docs/decisions/2026-12-25-dispute-won.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtfM4C5Ys4Qhk4oSjJ
