# Champion shop: one random champion in a random color, for coins

Eric's Champions tab: one button buys a random champion in a random color. **Nothing is on sale yet:** `SHOP.champions.roll` (core settings)
lists the champions that can be rolled, and it's empty until the director says which are ready.

**Done so far (server)**
- `core/src/champions.ts`: the roll. Each champion with a color left has the same chance and colors follow the `CHROMAS` weights; a champion and
  color you have is never rolled. Adding a chroma needs no migration.
- `POST /api/shop/champion`: takes 500 coins (a placeholder, `SHOP.champions.price`) and gives the copy in one ledger op. A retry answers the
  first result. Two buys at once never land the same pair. Closed in Belgium and while the shop rests, as crates are.
- `POST /api/shop/champion-on`: wears one you own, with its primary or secondary colors, saved on the account.
- Tables `champions` and `champion_on`, both `CREATE TABLE IF NOT EXISTS`. Both are in the account's download and its deletion.

**Still to come on this branch:** the locker's Champions tab, "Use" and "Swap colors" in the preview, the buy button and the reveal, the
Handbook, the area pages, the decision note, e2e.

**Player-visible changes so far:** none.

**Checks changed (old → new)**
- `server/test/account-data.test.ts`: the pinned columns gain the two new tables; the test account now buys and wears a champion.
- `server/test/ledger.test.ts`: `champions` joins the balance tables only `ledger.ts` may write; champion buys join the random ops.

**Run locally:** typecheck of every package; the champions, champion-shop, account-data and ledger tests. No e2e yet.

Full lane: `full-e2e`, an independent review and a delta review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXhA14seUVbetQzp8
