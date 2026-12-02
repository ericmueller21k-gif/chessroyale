## The shop in Chess Town

Eric, Dec 2: "I don't even see the shop in the town ... You can literally just put it right here." He approved the mockup ("Shop is good
... I like how it lights up") and asked for the street lamp in front of it to go.

**What changed**
- An emerald storefront with a gold "SHOP" sign stands on Colosseum Row between the Battle Tower and Boingo's Funhouse, in the place of
  the yellow look-alike (the second front west of Boingo's). It is drawn at that front's exact width and depth, so no other building
  moves. At night its sign, display windows, doorway and door lamps light up.
- A tap on the shop (its front, its lot or the sidewalk before it) walks you to its door and opens its card, "Shop" with Go in. Go in
  opens Shop & crates over the town, the same page the town bar's button opens. An arrow held into its lot opens the card too.
- The street lamp at (1, 39), in front of the shop's right display window, is gone. A square east would be in Boingo's frontage, and a
  square west is the shop's own front.

**Player-visible:** the new building, its card, and one street lamp fewer on Colosseum Row.

**Code:** `town/shop-front.ts` (the art), `rows.ts` (`RowSide.shop`) and `lookalike.ts` (`LookSpec.store`) place it, `world.ts`
(`SHOP_PLACE`, `onShop`), `render.ts` (the shop's tap, card anchor and test tap point), `Town.tsx` (its card and Go in), `sign-font.ts`
(`glyphRows`, for the sign's letters), `street-plan.json` (the lamp). Area page `docs/areas/town-square.md` ("The shop"); decision
`docs/decisions/2026-12-02-town-shop.md`.

**Lane:** targeted (town art and wiring). Specs: the town's (`e2e/town-street.spec.ts` and the town area's set via `e2e/areas.json`).

**Checks changed (old → new)**
- Added: `e2e/town-street.spec.ts` "the shop on Colosseum Row (Dec 2)": a tap on the shop walks you to (0, 39) and its card says
  "Shop" with Go in; Go in opens Shop & crates. Passed locally on phone and desktop.
- `e2e/helpers.ts`: `TownThing` gains "shop" (for `__townAt("shop")`). No other test changed or removed.
- Unit: `packages/app/test/town*` and `shop-grex.test.ts`, 505 tests, pass unchanged (the no-lamp-in-front rule among them).

**Stills:** branch `stills/town-shop`: `3-final-day-phone.png`, `4-final-night-phone.png`, `5-final-card-phone.png` (the mockup's
`1-day-phone.png` and `2-night-phone.png` before the lamp went).
