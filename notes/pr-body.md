Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started" and "it shouldn't be showing you anything
in the shop ... come back when you've started a run". Dec 8: "sell it for half of what you paid for it"; "a third of the shops show a dice block".
Full lane (tickets are a wallet the server keeps): please add `full-e2e`. No schema change. Decision: `docs/decisions/2026-12-08-tower-start-tickets.md`.

**Changed**
- `TOWER_SHOP.startTickets` 100. `POST /api/tower/shop/visit` (his page opening) pays it once per climb that has won a floor (`payStartTickets`,
  ledger op `tower-start:<run id>`, reason `tower-start`, guarded in its own statement), then answers the card and `start: {earned, total}`.
  Solo climbs and each party member's own copy; a host's guests none; the run keeps its id through the sign-in merge. With `startTickets`
  0 (turned off) or not a whole number above 0, nothing is paid and his page still opens (round 4: it threw, and the visit answered 500).
- The card's `climbing`. With no climb open and no tower party, his page is the seal alone, his box filling it: "Come back once you've
  started a climb." No shelf, inventory, Buy or refresh (Eric's own exception to "nothing hidden").
- The server refuses a buy or refresh outside a climb (409 with why, nothing spent); a tower party's page sends `party: true`. Selling stays open.
- Dice Block: `chance: 1 / 3` (core `shopStock`): on a third of visits at every floor from its unlock, the refresh included (was about 1 in 7
  from floor 5, 1 in 5 deep, and about half the visits that used the refresh). Counters before floor 5 deal exactly as before.
- Selling pays half of your latest buy's price (from the ledger; the card's `sellFor`), not half the price now, for every copy you hold
  (the director's call on the review: no net gain unless a price rises over 4x). The switch already matched
  Eric's words: tap your item and Buy becomes "Sell for N" in its box; tap a shop item and it's Buy again.
- Docs: `battle-tower.md`, `accounts.md`, the player Handbook (the 100, selling, and the best-move cap, which said 3 and is 10). Selling
  reads "half the price you paid the last time you bought it" in the Handbook and "half your latest buy's price" on the area pages.

**What players see:** the seal's line about the 100 and the purse's new total on the first visit after a won floor; outside a climb, his line
alone; Dice Blocks more often; Sell for half of what they paid. Stills at every key size: on `claude/director-notes`, `notes/assets/tower-start-tickets/`.

**Flag for the director:** restarting a climb after each floor-1 win pays 130 a win (vs 30 to 40 climbing on). Brief's rule as written; Eric can tighten it.
Also (round 4): his page's sell line `SELL_WORDS.why` still reads "The seal pays half what you paid." It's true for one copy, and the button
shows the number. I left it alone because it's a screen line outside round 4's brief.

**Checks changed (old → new)**
- `e2e/battle-tower.spec.ts` "the seal's shop across the lobby": routes `…/shop/visit` (was the GET) and sets `climbing: true` in its faked card.
- "the seal's shop v2": starts a climb first (outside one the page has no shelves); new: a shop item tapped after yours switches Sell back to Buy in its box.
- New test: "the seal outside a climb, and a climb's start tickets": his line alone, no shelf, Buy or inventory; +100 once; no second pay.
- Core `tower-shop.test.ts`: new check of the Dice Block's share (0.30 to 0.37 at six floors; refresh never adds it); new (round 4):
  `TOWER_SHOP.startTickets` is a whole number, 0 or more. Nothing removed.
- Server `tower-shop.test.ts`: 8 new tests (once per climb, never before a won floor or outside a climb, races, party, guest, merge, route, sell at half paid).
  Plus: outside a climb a buy or refresh is refused, nothing spent; `party: true` buys; selling still taken. Changed: tests that bought
  with no climb open one first; party tests send `party: true`; Extra Life's no-climb buy expects "Start a climb to shop.". Nothing removed.
  Round 4: "paid on the first visit...": the two tabs at once are now the first visits after the win (was: after the pay, expecting none),
  and expect exactly one `{earned: 100}`. New: "startTickets 0 (turned off) or not a whole number" (0, 0.5 and -100: nothing paid or
  written, the visit route answers 200 with the card and no `start`; set back, paid once). It fails without the fix (the ledger's throw).
- Guard tests in `docs/rules/eric.md`: none touched.

**Checks run:** typecheck passes; server `tower-shop.test.ts` 39 pass; core `tower-shop.test.ts` 19 pass; the other tower server tests and the
app's Handbook tests 229 pass; `npx playwright test e2e/battle-tower.spec.ts --grep seal --project phone`: 4 pass (round 3; round 4 changed no
screen or e2e check).

**Waits for Eric** before merging: whether restarting a climb after each floor-1 win (100 + 30 each time) needs tightening (the director recommends topping up to 100).

Lane: full (tickets are a wallet; `full-e2e`).
