# Spring Crate #1, Helper B's half: the magician and the garden

Branch `claude/spring-crate-magic` (merged with `claude/spring-crate` at 07610bda). Stills: branch `claude/spring-crate-magic-stills`, folder `stills/`.

## What players see (all only in Spring Crate #1)
| Item | Tier | Slot | Colors |
| --- | --- | --- | --- |
| Magician's Staff | Mythic | weapon | tips; the swirling light (second color) |
| Puddles' Watering Hose | Mythic | weapon | nozzle and handle; hose (second color) |
| Rabbit in a Hat | Legendary | head | band and lining (the hat is black, the rabbit white) |
| Magician's Cape | Epic | skin | outside; collar and lining (second color) |
| Garden Overalls | Epic | skin | overalls; shirt (second color) |
| Card Fan | Rare | weapon | the cards' backs |
| Sun Hat | Uncommon | head | the hat |
| Bow Tie | Common | face (under a hat) | the tie |

- The staff plays the Candy Cane's strand through the same code (`strandRound`, `strandParts`) and the same CSS. The cane draws as before.
- The rabbit ducks into the hat and pops up every 7 s. The hose squirts three drops every 8 s. Both are transforms and opacity, at rest most of the time.
- All three play in Chess Town from frames painted once (`TOWN_ITEM_FRAMES`). Frame times worn matched the no-item baseline locally (median 50 to 52 ms against 51 ms in the helper's container).
- New lines: each item's description in `crates.ts` (Eric can veto any item or line).

## Calls
- Magician item #2 is Rabbit in a Hat.
- The skeleton's placeholders became Bow Tie (for the wand, too close to the staff), Card Fan (for the watering can, too close to the hose) and Garden Overalls (for the gnome, whose own hat would clash with head items).
- On the Snowman and Gingerbread Man the rabbit's ear tips meet the usual clip above the square, as other tall hats do.

## Checks
- New: `packages/core/test/spring-magic.test.ts` (tiers, slots, colors, only in Spring Crate #1, the staff's town frames equal the cane's, both colors rolled). No existing check changed.
- Local: typecheck, `spring-magic.test.ts` and `crates.test.ts` pass (47 tests). No e2e spec added; the town and profile were checked with a throwaway spec (not committed).
- Lane: full (with the crate).
