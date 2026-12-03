# No coin packs while the balance is below zero (Dec 3, 2026)

The money review's issue 3: after a chargeback the balance can be below zero, and a pack bought then paid the debt first, so "520 coins"
gave 220 and its Refund said "You've spent the coins from this purchase", which wasn't true. **The call:** grey Buy with the reason while
the balance is below zero (`BUY_LINES.belowZero`, in the rule's order after the country, and in the checkout's statement) rather than show
each card's real coins: it's one server line the coin screen already renders, and it never sells a pack that gives less than it says.
The Refund line for unspent coins the wallet doesn't hold is now `REFUND_LINES.lowBalance`. The terms say earned coins pay the debt back
before you can spend or buy again. (The review's probe 4 expected such a pack to refund in full; no such pack is sold now.)
