# The payments audit's fixes

- **A payments hold covers friend trades.** It's checked at the offer, at each confirmation and as the trade settles, and a hold that starts ends the account's open trades. Both players
  read "This trade has ended.", since why is the held player's business.
- **Every coin buy sends the price it showed.** A page too old to send one is asked to reload and isn't charged. This replaces "a buy that sends no price still goes through"
  (2026-12-22-price-shown.md). Shops that take tickets or tokens, which are only earned by playing, are unchanged.
- **A refund on its way is finished whatever happens to the account.** A kept refund has its exact time until it's sent, then only its day.
- **A balance below zero follows the person,** whatever caused it, in the record that keeps the refund counts and for as long. It's taken once.
- **Coins that come late:** the page keeps asking for about five minutes, then stops. The coins arrive either way.
