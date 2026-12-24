# The payments audit's fixes

- **A payments hold covers friend trades,** at the offer, at each confirmation and as the trade settles. A hold that starts ends the account's open trades, and both players read
  "This trade has ended.", since why is the held player's business.
- **Every coin buy sends the price it showed.** A page too old to send one is asked to reload, which replaces "a buy that sends no price still goes through"
  (2026-12-22-price-shown.md). Shops that take tickets or tokens, only earned by playing, are unchanged.
- **A payment that went through is said before another page opens:** Pay, pressed after coming back from Stripe, closes the last checkout, and if it was paid, only the next press is a new Buy.
  Each press has its own Stripe key, since Stripe refuses a key sent again with another `expires_at`.
- **A refund on its way is finished whatever happens to the account.** It keeps its exact time until it's sent, then only its day. **A balance below zero follows the person,** once.
