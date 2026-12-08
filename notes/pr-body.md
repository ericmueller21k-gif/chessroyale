Eric, Dec 7-8: "Here's an extra 100 tickets to get you started"; "come back when you've started a run"; "a third of the shops show a dice
block"; "everything resets to 0. The tickets, the items, it's a fresh run is a fresh run"; "when you buy an item, it ... puts a new one in its place."
Full lane (`full-e2e`). Stored data: `tower_shop.shelf` (TEXT, by TOWER_COLUMNS). Decisions: `2026-12-08-tower-start-tickets.md`, `-tickets-last-one-climb.md`, `-items-last-one-climb.md`.

**Changed**
- `TOWER_SHOP.startTickets` 100: `POST /api/tower/shop/visit` pays it once per climb that has won a floor (op `tower-start:<run id>`).
  Solo climbs and each party member's own copy; a host's guests none. 0 turns it off (nothing paid, the page still opens).
- **Tickets and items last for one climb.** Every way a climb ends (a loss, a counted leave, floor 99, starting over, a party's new run,
  each member's copy in a party's room) takes the account's tickets and held items in the batch that ends it, once (`tower-end:<run id>`,
  `tower-end:<run id>:<item>`; ledger.ts `zeroStatements`/`zeroItemStatements`, minus what the statement reads), so a buy, sale or visit
  racing the end leaves no negative and no double. The restart farm closes. Starting over replaces only the climb it read, and waits
  (409 "You're on another floor right now.") while another floor of yours is under way, or while that climb hosts a party floor. A
  party's new run carries none of its ended members' items into its first floor; a party floor begins only while each item listed for
  its room is still held.
- Outside a climb (and not in a tower party): the seal's page is his line alone, Eric's exception to "nothing hidden"; the server refuses
  a buy, refresh or sale (409 "Start a climb to shop.", nothing spent; also a buy or sale whose climb ended meanwhile). A tower party's
  page sends `party: true`.
- **A bought item's spot refills** (core `shopShelf`, stored in `tower_shop.shelf` in the buy's batch; the buy checks the shelf unchanged,
  so of two racing tabs one is told "try again" and nothing is spent). The refresh is untouched; the page fades the new item in. Dice
  Block on a third of visits (`chance: 1 / 3`). A sale pays half the item's price.
- The town's "Run can't be played" New run shows the server's refusal. Docs: `battle-tower.md`, `accounts.md`, the Handbook.

**What players see:** the seal's 100 after a won floor; his line alone outside a climb; Dice Blocks more often; a new item in a bought
spot; the purse at 0 and the inventory empty after a climb. Stills: `claude/director-notes`, `notes/assets/tower-start-tickets/`.

**Calls:** a solo climb and a party copy open together share one purse (either end takes it; anything else reopens the farm). A host's
end leaves a guest's holdings; they go at the guest's own next climb's end. Items held from before this ships go at the next climb's end.

**Checks changed (old → new):** server `tower-shop.test.ts`: buys open a climb first; party tests send `party: true`; "an end racing a buy"
expects the item to go; "selling back for half what you paid" removed (with `paidFor`); 19 new (start tickets, every end path, races,
refill, a sale or buy outside a climb, starting over while a floor is under way elsewhere or hosted on the climb, at the look and in its
batch, a party floor's listed items still held, Extra Life's "Start a climb to shop."); the party test expects a new run's first floor
to carry only Cy's item. App `tower.test.ts`: 1 new (`startOver`). Rounds 7-8's each failed before its fix. `tower.test.ts` floor 99's
`total` 2970 → 0; `tower-dice`/`tower-items` pay or take per climb; `account-data.test.ts` pins `shelf`. Core: 4 new. e2e
`battle-tower.spec.ts`: the seal's shop routes `/shop/visit`, v2 checks the refilled spot; new "the seal outside a climb, and a climb's
start tickets". Guard tests: none.

**Checks run:** typecheck; whole server suite with core tower-shop, 2598 pass; `battle-tower.spec.ts --grep seal` phone 4/4. Round 8:
typecheck; server tower-shop, tower, -party(-do), -items, -squad, -dice, core tower-shop, app tower: 226 pass.
