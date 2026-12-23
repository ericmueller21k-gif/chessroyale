# Shop: every random buy shows its odds and full cost before you pay

Branch `claude/shop-odds`. Gaps 2, 4 and 6 of the shop brief, in the layout the director picked (version B). Gap 7 stays as it is
("SPECIAL OFFER") and gap 8 (the trades wording) is left out.

**What a player sees**
- The buy windows of the Winter, Beta, Spring and Boss Crates, the bundle, the crate key and a random champion show a gem and a chance
  per rarity (a champion's: per color), then small rows:
  - "Rarest item" or "Rarest items" (Winter 0.4%, Boss 0.18% each, bundle 0.04% each). A champion's rows are "Each champion" and
    "Rarest champion and color".
  - "Crate and its key 175" on the series crates (in place of "It opens with a crate key.") and the key. The key's also has "In a Mythic Crate: Always Transcendent".
  - "To buy these coins $1.99": the cheapest pack or packs that cover the price, only while coins are sold (`PAYMENTS.live`, off today).
- Over the gems, the bundle says "Odds for each crate" and the key "Odds in a Winter, Beta or Spring Crate".
- Chances here show one place from 1% up and two under it (26.9%, 0.56%, "under 0.01%"). The Handbook keeps its exact numbers.
- On a computer the window has two columns. On short phones its picture is smaller, so the window fits without scrolling.
- The Forge window gets "Rarest etchings 0.5% each" and the dollars row under its list of tiers.
- Each coin pack says "opens 1 crate with its key" up to "opens 37 crates with keys" (in a wide, short window, on one
  line with "or about N games of play").
- Above Pay: "You get a license to use what you buy in the game." with a Terms link.

**How.** Every number comes from core (`offerOdds`, `keyOdds`, `crateAndKey`, `cratesFor`, `centsForCoins`). No price or roll changes.

**Changed checks (old → new)**
- `e2e/shop.spec.ts` "crates and the bundle for coins": the Winter Crate window's note is `offerLine("gift")` → its gem count, "Crate and
  its key 175" and no "$". No standing rule's guard is changed.
- Added there: the crate, Boss, bundle and key windows fit inside 360 × 640 with the dollars shown (`?coinsales`, test servers only).
- New `packages/app/test/buy-odds.test.ts` (14 tests): against the Handbook's table, the real rolls, the settings and the packs.

**Local:** typecheck clean; unit tests of the touched files pass; the changed windows' e2e (shop, champion-shop, coins on phone and computer,
the Forge on phone) passes. Pictures at every key size, light and dark: branch `stills/shop-odds`, `stills/final/`.

**Lane:** full (odds and money on screen), unless the director says otherwise. Note: `docs/decisions/2026-12-23-buy-odds.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLq88oTfkmC4ibSHs
