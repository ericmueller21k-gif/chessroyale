# A refused buy brings every price (Dec 24, 2026)

- The review of #1752 found that a page left open over a sale's end kept old prices in two places: "Crate and its key" (125 when it
  costs 175) and the coin packs' "opens N crates with keys". Nobody was charged a price they weren't shown.
- The cause: a buy refused for its price told the page that one price only. It now carries them all (core `shopPrices`), and the page
  keeps them all. The coin packs count crates with the page's prices.
- The "50% OFF" ribbons and the line at the top now show only while a price is struck through, so they go with the sale (the review).
- Not covered: a page that has had no buy refused still shows its own prices until one is, or a reload.
