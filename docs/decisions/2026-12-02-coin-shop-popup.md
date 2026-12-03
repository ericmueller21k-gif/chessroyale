# The coin shop as a big pop-up (Dec 2, 2026)

Eric, Dec 2: "when we tap the coins to purchase, I don't even honestly think it needs its own page ... a whole screen pop up with an X in
the top right ... the same blue style that you did for the crates ... we can even put like a best value type of thing ... all the text at
the bottom ... just make it one line". He approved the mockup ("way, way better ... looking good"), the "+N%" chips included.

- The coin screen is now a pop-up over the shop (`CoinsPopup`, a `PageLayer`), in the crate room's blue in light mode too, as the room is.
- **Best value** and the chips are computed from the packs on sale (`bestValue`, `morePercent`), never a hard-coded pack. No "Most
  popular": nothing has been sold, so there's no basis yet.
- **The bottom line has two links:** the Handbook's Refunds chapter, and Purchases, where refunds are done (the Handbook can't list orders).
  Where a screen gives no way to open the Handbook (the inventory over a match), the link opens `/refunds` in a new tab.
- **The old notes left the screen:** no cash value is in the terms; refunds, support's email and chargebacks are in the Handbook. "Please
  don't spend money you can't afford to lose" moved to the Handbook's Coins and prices chapter. The tax line stays, small.
- Serious moments (heads-up, birth date, checkout, coins are in, refunds, chargebacks) stay the app's plain card.
- `PageLayer`: a layer over a layer gives the back gesture back to the one under it when it closes.
