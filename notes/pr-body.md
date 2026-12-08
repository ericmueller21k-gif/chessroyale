Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started" and "it shouldn't be showing you anything
in the shop ... come back when you've started a run". Dec 8: "sell it for half of what you paid for it"; "a third of the shops show a dice block";
"The tickets are based on the run. When your run ends, your tickets go to 0."; "ticket, everything resets to 0. The tickets, the items, it's a fresh
run is a fresh run"; "when you buy an item, it refreshes the item that you just bought and puts a new one in its place."
Full lane (tickets are a wallet the server keeps): please add `full-e2e`. Stored data: one new column, `tower_shop.shelf` (TEXT, added by
TOWER_COLUMNS as the shop's other columns were). Decisions: `docs/decisions/2026-12-08-tower-start-tickets.md`,
`docs/decisions/2026-12-08-tickets-last-one-climb.md`, `docs/decisions/2026-12-08-items-last-one-climb.md`.

**Changed**
- `TOWER_SHOP.startTickets` 100. `POST /api/tower/shop/visit` (his page opening) pays it once per climb that has won a floor (op
  `tower-start:<run id>`, guarded in its own statement), then answers the card and `start: {earned, total}`. Solo climbs and each party
  member's own copy; a host's guests none. With `startTickets` 0 or not a whole number above 0, nothing is paid and his page still opens.
- Round 5: **tickets last for one climb.** However a climb ends (out by a loss or a counted leave, floor 99, started over, a party copy its
  member agreed to end for a new party climb, each member's copy in a party's room), the account's tickets go to 0 in the batch that ends it,
  once: op `tower-end:<run id>` (reason `tower-end`), one leg of minus the balance as the statement reads it (ledger.ts `zeroStatements`), so a
  buy or visit racing the end leaves no negative and no double. **The restart farm closes**: starting over holds one climb's 130 at a time.
  Starting over replaces only the climb it read (one begun meanwhile makes it lose the race, asked again; same for a party's new run).
- Round 6: **items last for one climb too.** Every end path above takes the items you hold with the tickets, in the same batch, once: op
  `tower-end:<run id>:<item>` for each (ledger.ts `zeroItemStatements`, minus the count as the statement reads it), so a sale racing the end
  finds nothing held and can't pay after it. A host's guests keep theirs, as with tickets. Items in use mid-climb work as before.
- The card's `climbing`. With no climb open and no tower party, his page is the seal alone: "Come back once you've started a climb." The
  server refuses a buy, refresh or (round 6) sale outside a climb (409, "Start a climb to shop.", nothing spent or sold); a tower party's
  page sends `party: true` on all three.
- Dice Block: `chance: 1 / 3`: on a third of visits at every floor from its unlock. Selling pays half the item's price (round 6: round 4's
  latest-buy price from the ledger, `paidFor`, and the card's `sellFor` went; they only mattered for items carried between climbs).
- Round 6: **a bought item's spot refills.** The buy deals that spot one new item (core `shopShelf`: drawn by weight from what this visit
  hasn't shown, the Dice Block only if its roll put it on, then the usual fallbacks), stored as `tower_shop.shelf` in the buy's own batch,
  so a reload or a second tab shows the same; the buy's statement checks the shelf unchanged (two tabs: one is refused "try again",
  nothing spent). The refresh and its count are untouched. The page shows the new item in that spot with the tower's fade, no shift.
- Docs: `battle-tower.md`, `accounts.md`, the player Handbook (the 100, selling, the best-move cap, "Tickets and items last for one climb.
  When it ends, they're gone.", "He buys and sells only while you're on a climb.", "When you buy one, he puts a new item in its place.",
  "half of what you paid").

**What players see:** the seal's 100 on the first visit after a won floor; outside a climb, his line alone; Dice Blocks more often; Sell for
half of what they paid; the purse at 0 and the inventory empty after a climb ends (a solo floor 99's result says "You have 0 tickets.");
a bought item's spot showing a new item. Stills: director-notes
`notes/assets/tower-start-tickets/`.

**For Eric (round 5):** a solo climb and a party copy open together share one purse, so either one's end takes it all (zeroing only when no climb
is left would keep the farm open through a parked party copy).
**For Eric (round 6):** a host's guest holds no climb of the host's, so the host's end leaves the guest's tickets and items (as round 5 did for
tickets); they go with the guest's own next climb's end. Items held from before this ships go at your next climb's end too.

**Checks changed (old → new)**
- `e2e/battle-tower.spec.ts`: "the seal's shop" routes `…/shop/visit`; "v2" starts a climb first; new "the seal outside a climb, and a climb's start tickets".
- Core `tower-shop.test.ts`: new: the Dice Block's share; `startTickets` a whole number, 0 or more. Nothing removed.
- Server `tower-shop.test.ts`: 8 new (start tickets) and, round 5, 3 new in "tickets last for one climb": each end path takes them once (started
  over, out by a loss and by a counted leave, a party's room, a party's new run, a host's guest keeping theirs, the end sent again); a buy or a
  visit racing an end; two tabs ending or starting over at once; the next climb paid its own 100. Earlier changes: buys open a climb first, party
  tests send `party: true`. Nothing removed.
- Round 5, changed: `tower.test.ts` "floor 99 won": its answer's `total` 2970 → 0, plus the `tower-end` leg and Bo's tickets 0 after his top.
  `tower-dice.test.ts` "once a run; a new run hears it again": pays the new climb its own tickets (they carried before).
- Round 6, changed (old → new):
  - Server `tower-shop.test.ts`: "hands full" bought one item twice from the counter → buys the counter's three (a bought item leaves it);
    "a second Crystal Ball" → the second shows on the next floor's counter, greyed "You have one"; the m3 race buys the first item and the
    one dealt into its spot; "selling back" buys the item dealt in, and starts a floor of the open climb (starting over now takes the items);
    "outside a climb": a sale there is refused, one with `party: true` taken (was: taken); the #1316 and delta-review sell helpers send
    `party: true`, as their buys do; "an end racing a buy": the item bought just before the end now goes with it (was: kept).
  - Removed: "selling back for half what you paid" (round 4's `paidFor`, gone). New: "a bought item's spot refills" (2), "each way a solo
    climb ends takes the items" and "a sale racing a climb's end"; the party end test checks items too.
  - `tower-items.test.ts` Queen's Return: "a new climb carries one in again" → starting over takes the held one; one given for the new climb
    goes in. `tower.test.ts` and `account-data.test.ts`: the download's `shopBought: []`; the schema pin's `tower_shop` gains `shelf`.
  - Core `tower-shop.test.ts`: 2 new (`shopShelf`). e2e `battle-tower.spec.ts` "the seal's shop v2": bought the same item twice → buys it,
    checks the new item in its spot (the other two and the slot boxes unchanged, the refresh 1/1, the server's card the same), then buys
    that one; the sale checks `n` 0.
- Guard tests in `docs/rules/eric.md`: none touched.

**Checks run (round 5):** typecheck passes; the whole server suite, 2574 pass; core tower-shop and the app's Handbook tests pass. No e2e run
locally: no tower screen or e2e check changed (the Handbook gains one sentence).
**Checks run (round 6):** typecheck passes; the whole server suite with core tower-shop, 2598 pass; the app's Handbook and tower tests
pass; `e2e/battle-tower.spec.ts --grep seal` on phone: 4 passed (the seal's three and the piece items). The page's layout doesn't change
(the e2e checks the slots' boxes before and after a buy), so no key-size sheet: the director decides if one is wanted.

Lane: full (tickets are a wallet; `full-e2e`).
