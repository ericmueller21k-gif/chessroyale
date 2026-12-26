# The opening-day rehearsal: what it fixed (Dec 26, 2026)

Every opening switch was set on one branch and the game walked as a player. Fixed now, as each is right with the switches off too:

- **A first purchase never reached Stripe.** The birthday question's answer dropped how the server takes payment, so the app opened
  "Test checkout" with a dead Pay. The app now keeps it (`afterBand`), and the Stripe e2e test answers the question.
- **No Stripe key, no sales.** With `PAYMENTS.live` on and no readable key, packs showed prices nobody could pay. They now say they
  aren't on sale (`salesFor`).
- The privacy policy's Stripe line follows `PAYMENTS.live`, and the HunChess Crate says "This crate isn't out yet."
- Tests that assumed beta settings hold with the switches on or off.
