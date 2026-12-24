# Shop: every random buy shows its odds and full cost before you pay

Branch `claude/shop-odds`, in the layout the director picked (version B).

**What a player sees**
- The buy windows of the Winter, Beta, Spring and Boss Crates, the bundle, the crate key and a random champion show a gem and a chance
  per rarity (a champion's: per color), then small rows:
  - "Rarest item" or "Rarest items" (Winter 0.4%, Boss 0.18% each, bundle 0.04% each). A champion's rows are "Each champion" and
    "Rarest champion and color". Every crate and the key also say "Bonus item 25%".
  - "Crate and its key 175" on the series crates (in place of "It opens with a crate key.") and the key. The key's also has "In a Mythic Crate: Always Transcendent".
  - "To buy these coins $1.99": the cheapest pack or packs that cover the price, only while coins are sold (`PAYMENTS.live`, off today).
- Over the gems, the bundle says "Odds for each crate" and the key "Odds in a Winter, Beta or Spring Crate". The bundle's line now ends
  "Otherwise it's a Winter, Beta or Spring Crate, each equally likely." The Handbook's forge line says "equally likely" too.
- Chances here show one place from 1% up and two under it (26.9%, 0.56%, "under 0.01%"). The Handbook keeps its exact numbers.
- On a computer the window has two columns. On short phones its picture is smaller, so the window fits without scrolling.
- The Forge window gets "Rarest etchings 0.5% each" and the dollars row under its list of tiers.
- Each coin pack says "opens 1 crate with its key" up to "opens 37 crates with keys" (in a wide, short window, on one
  line with "or about N games of play"). On a phone the pop-up's sections sit 3 px closer, so it still shows whole.
- Above Pay: "You get a license to use what you buy in the game." with a Terms link.

**Changed checks (old → new)**
- `e2e/shop.spec.ts` "crates and the bundle for coins": the Winter Crate window's note is `offerLine("gift")` → its gem count, "Crate and
  its key 175" and no "$". No standing rule's guard is changed.
- `shop.test.ts` (core) and `handbook.test.ts`: the bundle's sentence, "a Winter Crate, a Beta Crate or a Spring Crate" → the shorter one.
- Added in `shop.spec.ts`: the crate, Boss, bundle and key windows fit inside 360 × 640 with the dollars shown (`?coinsales`, test servers only).
- New `packages/app/test/buy-odds.test.ts` (15 tests): against the Handbook's table, the real rolls, the settings and the packs.

**Local, on main merged in:** typecheck clean; 782 unit tests of the shop, crates, Forge and payments; e2e of the shop, crates, champions,
Handbook, coins and Forge (46 passed). Pictures at every key size, light and dark: branch `stills/shop-odds`, `stills/final/`.

**How.** Every number comes from core (`offerOdds`, `keyOdds`, `crateAndKey`, `cratesFor`, `centsForCoins`). No price or roll changes.
**Lane:** full (odds and money on screen), unless the director says otherwise. Note: `docs/decisions/2026-12-23-buy-odds.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLq88oTfkmC4ibSHs
