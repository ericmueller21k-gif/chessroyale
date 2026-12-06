## The delta review's fixes (62027af2..a6f1f76b, Dec 6)

Branch `claude/tower-shop-pieces`, commits a0a84a20 and 28b05b16 (on afb3bd04). Lane: full.

**What changed**
- **Major, the board during a party's second landing** (`TowerItem.tsx` `itemShownBoard`): each item moment still playing or to come
  hides its own piece until its drop; the turn's first item moment is no longer the only one read. During Bo's Knight's banner the board
  shows Ann's Pawn and not the Knight; after its drop, both.
- **The first holder's chip while the second item is weighed** (`TowerItemChip.tsx` `landsAt`): while the bosses think, a landed item
  greys again only if the screen's own view (`phase.boss`) doesn't have it landed yet (solo's snapshot from before its step). A party's
  first item, which the room's view already has landed, stays lit.
- **The free leave's give-back in the leave's own batch** (`tower-shop.ts` `leaveFreeWithItem`, replacing `giveBackTowerItem`):
  used, the give-back (`when`: used and the floor under way) and the run's UPDATE go in one `sql.batch`, and the give-back's outcome is
  the leave's. Not used yet, the leave alone, only while still unused; a use landing in between is caught and given back in the batch.
- **A dropped item's ask** (`lobby.ts` `dropGoneItems`): when the ask the host is weighing is no longer the step due (its holder gone),
  the ask ends (`bossKey`, `step` cleared) and `nextRound` runs now: the next item is asked afresh under a new key, or the crowd's turn
  begins. The host's late answer about the dropped item is ignored.
- **The item record is the device's word** (docs, comments): "the device's report of the landing, paid for with the item". Helped wins
  keep counting in the wins and their tail (the mark is the device's to make). The guard's reason line now says how many wins it left
  out of the strongest boss and highest floor ("5 wins with a tower item left out of these"; `numbers.helped`).
- **Carry limit (call: refuse)**: a buy is refused while a solo floor of yours whose item has landed is under way (`usedMidFloor`: the
  buy's pre-read, and the same condition in its ledger statement). A few lines, so refused rather than accepted as an edge.
- **Nits**: `.ti-wait` ellipsis (`min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`; the no-op on `.ti-words`
  removed). "Wait: move 11" / "Wait: move 13", the move the item can land on. A party floor ending free or dying keeps a landed item used,
  and "Wait: 2 pawns down" while in check: both recorded as accepted in the decision note.

**Player-visible**
- The chip says "Wait: move 11" (Bishop) and "Wait: move 13" (Knight), was 10 and 12. Words still fit 360 px (the e2e's fit check).
- On a party floor with two items landing at one turn's start, the second piece no longer shows during its own banner, and the first
  holder's chip stays lit while the second is weighed.
- With a floor's item landed in another tab, the shop refuses a buy: "Finish the floor you're playing before you buy another item."
- Admin: the boss guard's last reason line names the wins with a tower item it left out.

**Checks changed (old → new)**
- core `tower-shop.test.ts` (waiting words): "Wait: move 10" / "Wait: move 12" → "Wait: move 11" / "Wait: move 13".
- `e2e/battle-tower.spec.ts` ("the piece items"): the expected waiting words, the same change.
- chess `tower-items.test.ts` ("dropTowerItems"): uid-c's item landing from a `null` answer asked for uid-b's (the fallback accepted) →
  the ask changes to uid-c's (index 2) and it lands on its own answer's square, not the first.
- anticheat `boss-guard.test.ts` (the helped floors): the reason line `toContain` → the whole line, with "5 wins with a tower item left out
  of these"; `helped` 5 / 0 / 25; the flag the same as without items.
- New: app `tower-item.test.ts` (the board through a party's two landings; the first holder's chip, room and solo); server
  `tower-items.test.ts`: the leave's batch failing then retried, and a use landing just before the leave; a buy refused mid-floor and in a
  race (its ledger statement); a dropped item's ask through `LobbyCore` (late answer ignored, the next asked under a new key, landing on
  its own answer). Each new check fails on the code before it.
- None removed. No guard test of Eric's rules edited (`banners.test.ts` untouched).

Ran: typecheck; the unit tests of core, anticheat, server and app (431 files, 6,661 tests) and chess `tower-items` and `boss-guard`;
and `e2e/battle-tower.spec.ts` "the piece items" on a phone, locally: passed (360 px: "Wait: move 11" 199 of 242 px, "Wait: move 13" 178,
the widest, "Wait: 2 pawns down", 226 as before). CI runs the full suite (`full-e2e`).

Not done: a frame-by-frame watch of two items landing at one turn's start. It can't be staged: from the test switch's start (`?item=1`,
one pawn gone) no two items can land together (a ninth pawn, or a third minor piece beside 8 pawns, is a position the engine refuses), and
no other start exists. The app unit check covers it, frame times from the real `momentsOf`.
