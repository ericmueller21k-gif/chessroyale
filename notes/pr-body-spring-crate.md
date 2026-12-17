Spring Crate #1 (Eric, Dec 17): a new crate, the only source of its 17 Easter, spring and magician items, also in the bundle's draw.

**What players see**
- **Spring Crate · #1** (`spring-1`): a yellow box with a green ribbon and daisies; its tiers come in Easter eggs that crack open. Winter's odds (Common 40, Uncommon 26, Rare 18, Epic 14, Transcendent 2: Legendary 80, Mythic 20). Its items come from no other crate (`only`); the Mythic and Forge Crates are unchanged.
- Eric's items:
  - Mythic **Easter Bunny Hood** (white; the inside of its ears rolled).
  - Mythic **Magician's Staff** (black; the tips and the swirling light rolled, the candy cane's strand code).
  - Mythic **Puddles' Watering Hose** (the nozzle and the hose rolled; three drops squirt every 8 s).
  - Legendary **Easter Basket** (body and handle rolled; yellow, green and blue eggs).
  - Legendary **Carrot Sword** (Orange 80%, Yellow 10%, Purple 10%).
  - Legendary **Rabbit in a Hat** (the second magician item; the rabbit ducks and pops up every 7 s).
- Fillers, for Eric's veto: Epic Eggshell Helmet, Umbrella, Magician's Cape, Garden Overalls; Rare Flower Crown, Card Fan; Uncommon Tulip, Sun Hat; Common Bunny Ears, Bunny Nose, Bow Tie.
- The Shop has a sixth card, "Spring Crate" (75 coins); a computer shows six cards a row at 1366 × 768 (names wrap to two lines there).
- **Odds that changed:** the bundle's non-Mythic crates are Winter, Beta or Spring evenly (31.7% each, was 47.5% of two). The bonus pool has one more crate. Rewards stay Winter Crates.
- The animated items play in Chess Town from frames painted once (`TOWN_ITEM_FRAMES`); frame times worn matched the no-item baseline.

**Calls** (`docs/decisions/2026-12-17-spring-crate.md`, `…-spring-crate-magic.md`): Winter's count per tier (3, 2, 2, 4, 3, 3); the hood's ears hang down its sides (an item rises at most 9 points above the square); placeholders swapped (wand → Bow Tie, watering can → Card Fan, gnome → Garden Overalls) to avoid near-duplicates and hat clashes.

**Changed checks (old → new)**
- `e2e/shop.spec.ts`, the Shop tab's page (not an eric.md guard): five cards → six; cards a row at 1366 × 768: 5 → 6; the bundle's crates plus Spring.
- `e2e/crate-banner.spec.ts`: series crate rows 3 → 4.
- core `crates.test.ts`: crate ids plus `spring-1`; the Mythic Crate's list is the crates that aren't `only`. core `shop.test.ts`: bundle shares 0.475 × 2 → 0.95 / 3 × 3.
- app `handbook.test.ts`: a Spring column and the price and bundle lines. server `crate-buy.test.ts`: the bundle's scripted draws.
- New: `crates.test.ts` "Spring Crate #1", `spring-magic.test.ts`, `crate-buy.test.ts` (card, bundle, open).
- Review fixes: `e2e/shop.spec.ts` six-up fit: box within the card ± 4 px → within the card's border box exactly, plus every line of the words inside the card (names 14 px at six-up). `crates.test.ts` adds a boss ride in each carrot color → red, and `itemColorName` names. Also: the opening's "#1" clear of the title, the card line "A crate of Easter, magic and garden items.", the bunny hood's ears upright, the internal handbook's Spring paragraph.

**Lane:** full (crate odds, the bundle, coins): `full-e2e` and an independent review. Stills: `claude/spring-crate-stills`, `claude/spring-crate-magic-stills`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
