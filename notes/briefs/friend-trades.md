# Friend trades: players move items to each other; any money is theirs, off our site (PARKED until Eric says go; its shape and the Belgium call AGREED by Eric, Dec 14)

## Eric's words (Dec 14)
"No I mean like a way they can trade it even if off our site for money, like if someone wanted it and said hey I'll give you $100,
how do we allow that while also not being involved or profiting." Earlier the same night: click a friend's name → trade; both accept
the trade as is; no last-second swaps; a message about how trades are final; "the most simplified version... ready to be switched
on". The market and cash-out (market-design.md) are shelved.

## Shape (director's proposal, Dec 14; the design note confirms or improves it)
- On our site only items move: a trade (items both ways) or a gift (one way; that's how an off-site sale finishes). No money, no
  prices, no fee; we're never a party to a payment and take nothing.
- Friends only, from a friend's name. A trade window: either side changing anything clears both "Ready"; then a final screen listing
  exactly what each gets, "Trades are final", both confirm. Server: one ledger batch swaps every item, guarded on each copy still
  owned and on the trade's version, with an op id (no dupes, no lost items, no double runs); the daily balance check covers it.
- Holds: email verified to trade; items bought with recently bought coins can't be traded for N days (chargeback laundering);
  a hold after a new sign-in or email change. Never tradeable: admin copies, starters; decide returns-window items.
- Terms and Handbook say plainly: off-site deals are between players, we can't see, refund or reverse them; scams are on the
  players; a trade made from a stolen account is reviewed by hand (Eric: re-add, ban).
- Legal call (ours, written down): transferable items from paid crates have outside value (the Valve and Dutch/Belgian cases).
  Recommend allowing it with crate buying off in Belgium (and decide the Netherlands), a per-category switch to make crate items
  untradeable if ever needed, and Stripe's terms checked.
- `TRADES.enabled` false in settings.ts; admins try it first. Full lane (wallets, stored data). Mockups (phone, computer) first.
