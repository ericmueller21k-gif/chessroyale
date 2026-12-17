# Spring Crate #1 (Helper A's half: the crate, its Easter and spring items)

**What changed for players**
- A new crate, **Spring Crate · #1** (`spring-1`): a yellow box with a green ribbon and daisies. Its tiers come in Easter eggs that crack open. Winter's odds: Common 40%, Uncommon 26%, Rare 18%, Epic 14%, Transcendent 2% (Legendary 80, Mythic 20).
- 17 items, Winter's count per tier with 3 Legendary and 3 Mythic (3, 2, 2, 4, 3, 3). Helper A's nine, for Eric to veto:
  - Common: **Bunny Ears** (head), **Bunny Nose** (face). Uncommon: **Tulip** (weapon). Rare: **Flower Crown** (head).
  - Epic: **Eggshell Helmet** (head, two colors), **Umbrella** (weapon, two colors).
  - Legendary: **Easter Basket** (weapon; body and handle rolled, eggs fixed), **Carrot Sword** (weapon).
  - Mythic: **Easter Bunny Hood** (head; white, the insides of the ears rolled).
- The Carrot Sword rolls its own colors: Orange 80%, Yellow 10%, Purple 10%. The odds panel and the Handbook say so.
- Its items come from no other crate. The Mythic Crate's and the Forge Crate's lists and odds are unchanged.
- The Shop has a sixth card, "Spring Crate" (75 coins, "A crate of Easter and spring items."). A computer shows six cards a row where it showed five.
- **Odds that changed:** the bundle's non-Mythic crates are now Winter, Beta or Spring evenly (31.7% each, was 47.5%). The bonus crate's pool has one more crate. Rewards stay Winter Crates.
- New text: "Common egg" (and each tier's), the Handbook's "A Winter Crate, a Beta Crate or a Spring Crate costs 75 coins", "The Spring Crate's items come from no other crate. The Carrot Sword comes in its own colors: Orange 80%, Yellow 10% or Purple 10%."

**Calls made** (docs/decisions/2026-12-17-spring-crate.md): two Rare and four Epic fillers so the count matches Winter's; the crate is `only`; stored name "Spring Crate · #1" so the Shop says "Spring Crate"; the hood's ears hang down its sides (an item may rise only 9 points above the square).

**Changed checks (old → new)**
- e2e/shop.spec.ts, the Shop tab's page: five cards → six ("Spring Crate" before "Crate Key"); cards a row at 1366 × 768: 5 → 6; the bundle's crates counted over Winter, Beta, Mythic → plus Spring. Needs Eric's OK if the shop page counts as his mockup's guard.
- e2e/crate-banner.spec.ts: series crate rows 3 → 4.
- core crates.test.ts: crate ids `[beta-001, winter-1]` → plus `spring-1`; the Mythic Crate's list is the crates that aren't `only`.
- core shop.test.ts: bundle crates and shares (0.475 each of two → 0.95 / 3 each of three); the bundle's words.
- app handbook.test.ts: the odds table has a Spring column; the price and bundle lines. server crate-buy.test.ts: the bundle's scripted draws.
- New: crates.test.ts "Spring Crate #1" (odds, only-here, the carrot's color odds, worn colors, the admin copy); crate-buy.test.ts (card, bundle, open).

**Tests**: typecheck clean; core crates and shop, app handbook, server crate-buy and admin-copies pass locally. Full unit and e2e runs are CI's. Helper B's eight placeholder items have no drawings on this branch.

**Lane**: full (crate odds, the bundle's odds). Stills: branch `claude/spring-crate-stills`, commit 4456d6bf2, folder `stills/`.
