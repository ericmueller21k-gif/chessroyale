## Battle Tower: 100 tickets to start a climb, the seal outside a climb, more Dice Blocks, selling at half paid

Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started" and "it shouldn't be showing you anything
in the shop ... come back when you've started a run". Dec 8: "sell it for half of what you paid for it"; "a third of the shops show a dice block".
Full lane (tickets are a wallet the server keeps): please add `full-e2e`. No schema change. Decision: `docs/decisions/2026-12-08-tower-start-tickets.md`.

**Changed**
- `TOWER_SHOP.startTickets` 100. `POST /api/tower/shop/visit` (his page opening) pays it once per climb that has won a floor (`payStartTickets`,
  ledger op `tower-start:<run id>`, reason `tower-start`, guarded in its own statement), then answers the card and `start: {earned, total}`.
  Solo climbs and each party member's own copy; a host's guests none; the run keeps its id through the sign-in merge.
- The card's `climbing`. With no climb open and no tower party (round 2, per Eric's "nothing hidden, nothing shifts"), his page keeps the open
  shop's layout at every size: he says "Come back once you've started a climb."; today's three items and the chosen one's box are greyed; the
  inventory shows what you carry; Buy and "Refresh items" are greyed; nothing can be tapped but Back and the seal; and the line under the
  buttons says "Start a climb to shop." Nothing moves when a climb opens.
- The server refuses a buy or refresh outside a climb (409, "Start a climb to shop.", the card with it; nothing spent, the refresh kept).
  A host's guest holds no climb and the server can't see a party between floors, so the page sends `party: true` while you're in one;
  a forged flag only buys at the counter's price, as every buy outside a climb did before. Selling back stays open.
- Dice Block: `chance: 1 / 3` (core `shopStock`): on a third of visits at every floor from its unlock, the refresh included (was about 1 in 7
  from floor 5, 1 in 5 deep, and about half the visits that used the refresh). Counters before floor 5 deal exactly as before.
- Selling pays half of your latest buy's price (from the ledger; the card's `sellFor`), not half the price now. The switch already matched
  Eric's words: tap your item and Buy becomes "Sell for N" in its box; tap a shop item and it's Buy again.
- Docs: `battle-tower.md`, `accounts.md`, the player Handbook (the 100, selling, and the best-move cap, which said 3 and is 10).

**What players see:** the seal's line about the 100 and the purse's new total on the first visit after a won floor; outside a climb, his line
and the whole shop greyed, with "Start a climb to shop." under the buttons; Dice Blocks more often; Sell for half of what they paid. Stills at every key size: `notes/assets/tower-start-tickets/` (`closed-key-sizes.png` retaken for round 2).

**Flag for the director:** restarting a climb after each floor-1 win pays 130 a win (vs 30 to 40 climbing on). Brief's rule as written; Eric can tighten it.

**Checks changed (old → new)**
- `e2e/battle-tower.spec.ts` "the seal's shop across the lobby": routes `…/shop/visit` (was the GET) and sets `climbing: true` in its faked card.
- "the seal's shop v2": starts a climb first (outside one the page has no shelves); new: a shop item tapped after yours switches Sell back to Buy in its box.
- New test: "the seal outside a climb, and a climb's start tickets". Round 2, old → new: "no shelf, Buy or inventory hidden" → three items on
  the shelf, every slot and a held item disabled, Buy and the refresh disabled, the foot "Start a climb to shop.", and the seal, shelf, item
  box, inventory, Buy and refresh in the same boxes once the climb opens; +100 once; no second pay.
- Core `tower-shop.test.ts`: new check of the Dice Block's share (0.30 to 0.37 at six floors; refresh never adds it). Nothing removed.
- Server `tower-shop.test.ts`: 8 new tests (once per climb, never before a won floor or outside a climb, races, party, guest, merge, route, sell at half paid).
  Round 2: a new test (outside a climb a buy or refresh is refused with why, nothing spent; `party: true` buys; selling still taken; a climb
  open buys). Changed, old → new: the tests that bought with no climb now open one first (`climber`), and the party tests' `buyOne` sends
  `party: true`; Extra Life's no-climb buy expects "Start a climb to shop." (was "Start a climb first", which its greyed slot still says);
  the sale-at-half test's gift is any item but the one bought (a climb changes the counter it drew from). Nothing removed.
- Guard tests in `docs/rules/eric.md`: none touched.

**Checks run:** `npm run typecheck` passes; vitest core, server and app: 434 files, 6654 tests pass; e2e phone: the 4 seal tests pass (3.3 min).
Round 2: typecheck passes; vitest, the impact map's starred tower suites plus the other shop callers: 14 files, 293 tests pass;
`npx playwright test e2e/battle-tower.spec.ts --grep seal`: 4 pass on phone (all four are `@phone-only`, so desktop runs none).
