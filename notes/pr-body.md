## Coin shop: a big pop-up with crate-room flair (Eric, Dec 2)

Eric: "it should be like a pop-up, big pop-up that's most of the screen ... the same blue style that you did for the crates ... a best
value type of thing ... all the text at the bottom ... just make it one line". He approved the mockup (`stills/coin-shop-popup`), "+N%" chips included.

**Lane:** targeted (screens, a shared component: `PageLayer`). Specs: `e2e/profile.spec.ts` (the coin flow lives there).

### What changed
- `screens/Coins.tsx`: `CoinsScreen` (a page) became `CoinsPopup`, a `PageLayer` over the shop. Its ✕, Escape, a tap outside and the back gesture close it.
- `payments.ts`: `bestValue` (most coins per dollar among the packs on sale; a tie goes to the bigger pack), `morePercent` (the "+N%"
  chips against the pack giving the fewest coins per dollar, none under 2%) and `pileSize`. `earnLine` is now one short line. The notes'
  words (`COIN_WORDS.notes`, `problem`, the titles) left the screen.
- `Shop.tsx` and `App.tsx`: the pop-up opens over the shop. `onHandbook` opens the Handbook at Refunds, and where none is given (the
  inventory over a match) `/refunds` opens in a new tab.
- `PageLayer.tsx`: a layer over a layer gives the back gesture back to the one under it when it closes.
- `styles.css`: the pop-up's CSS replaces the coin page's. Every card has a 2 px border, and the phone's wide slot is the last card on
  its own row, so a new Best value changes a color but never a size.
- Handbook, Coins and prices: "Please don't spend money you can't afford to lose." moved there from the old notes.
- Docs: `docs/areas/payments.md`, `docs/decisions/2026-12-02-coin-shop-popup.md`.

### What players see
- The shop's coin count opens a big blue pop-up over the shop with an ✕, the same in light mode. Inside: your coins, one "Play to earn"
  line, the line box, five pack cards (coin piles, gold prices, "or about N games of play", "+N%" chips, Best value on the 6,000 pack),
  the tax line, and one bottom line: "Refunds and chargebacks ›" (the Handbook at Refunds) and "Your purchases ›".
- The heads-up, birth date, checkout, "coins are in" and Purchases are the same plain cards as before, now over the pop-up.
- On a phone browser with its bars (390 × 664), the pop-up scrolls inside itself to the last card and the bottom line. At 390 × 844 everything fits.

### Checks changed (old → new)
- `e2e/profile.spec.ts`, "buying coins …": closing by `.coins-page .fd-back` → the pop-up's ✕. The coin count is read from
  `.coins-page .shop-coins` → `.coins-count`. Added checks: it opens over the shop (the shop is still there and the address stays
  `/shop`); ✕, Escape and Back each close it; Best value is on the computed pack (6,000, then 2,300 once the server drops 6,000) and the
  pack box keeps its height; the "+4%" chip shows on the 520 and none on the 200; nothing overlaps at 320, 375 and 430 px; "Your
  purchases ›" opens Purchases over it; "Refunds and chargebacks ›" opens the Handbook at Refunds.
- `packages/app/test/coin-screen.test.ts`: the word-for-word checks of `COIN_WORDS.notes` and `.problem` are removed (those words
  left the screen). `earnLine` contains "about 140 an hour" → equals "Play to earn about 140 coins an hour.". Added: `bestValue`,
  `morePercent` and `pileSize`.
- No guard test from `docs/rules/eric.md` was changed.

Run locally: typecheck; `packages/app` unit tests (227 files pass); `e2e/profile.spec.ts -g "buying coins"` on phone and desktop (pass).
