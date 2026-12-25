# Undoing a chargeback the bank decided in our favor (Dec 25, 2026)

The Payments tab gains **Undo chargeback** and **Take coins**. An admin presses them. Nothing is undone by itself.

- **Only a dispute Stripe says we won can be undone.** Until then the bank holds the money, so coins given back would be coins nobody paid
  for. The same goes when another dispute of the payment is open or lost, or when Stripe doesn't answer.
- **A refund the dispute stopped is sent when it's undone.** Otherwise the buyer would have neither the coins nor the money.
- **Money sent back by hand during the dispute keeps its share of the coins.**
- **The hold and the closing go only if this chargeback caused them,** or if too few are left to cause one. An account closed more than 90 days
  stays closed, as with Reopen.
- **If the bank takes the money back after an undo, that's a new chargeback.** The webhook asks Stripe first, so a late event does nothing.
- **The buyer gets no line in the game.** The purchase shows as paid again, and support is already in touch by email.
- **Take coins takes the whole number asked or none,** so a mistake is never half corrected.
