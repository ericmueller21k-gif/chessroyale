# Coin shop pop-up: mockup (step 1)

Stills (390 × 844 phone, 1440 × 900 computer, at 2x), built in `coin-shop.html` with the game's real coin art and pixel font:
- `phone-dark.png`: the pop-up over the shop, as it opens: coin count, one "Play to earn" line, "Tap a price to buy.", five packs.
- `phone-light.png`: the same in light mode, for a 16-17 account with $15.00 left this month: the packs over its limit greyed (still
  shown), its line on top where a tapped greyed pack's line also shows.
- `computer.png`: the five packs in one row; the pop-up sized to its content, about two-thirds of the screen.

Calls:
- **The pop-up is the crate room's blue in light mode too**, as the crate room is; light mode changes only the screen behind it.
- **Best value** goes on the pack with the most coins per dollar, computed from `PAYMENTS.packs` (today 6,000 for $49.99). On a phone it's
  the wide card at the bottom; on a computer the last of the row.
- **No "Most popular".** Nothing has been sold yet (`PAYMENTS.live` is off), so there's no basis for it; it can come once real sales say.
- **"+N%" chips** (computed too): coins per dollar compared with the smallest pack (+4, +10, +14, +19). Optional; drop them if they
  read as clutter.
- **Every pack keeps "or about N games of play"** (Eric's rule, Nov 17).
- **The bottom is one line with two links:** "Refunds and chargebacks ›" opens the Handbook at its Refunds chapter, and "Your purchases ›"
  opens the Purchases sheet. Refunds are done from Purchases, and the Handbook can't list your orders, so it stays one tap away.
- **The long notes go** (cosmetic, no cash value, "please ask before a chargeback"): the Handbook's Refunds chapter and the heads-up say them.
  The tax line stays, small, since US and California price display needs it.
- Serious moments (heads-up, birth date, checkout, coins are in, refunds, chargebacks) stay the plain card over the pop-up, unchanged.
- The ✕ is 44 px; Escape and Back close it. On a short phone the pop-up scrolls inside itself; at 390 × 844 everything fits.
