# Delta review: PR #1316, tower shop v2 phase A, the review's fixes (f3f74b7f..8cee643a)

**Verdict: MERGE.** No blocker and no major. Every finding is fixed at its cause, and each has a test that fails without its fix. One
new minor (a guest who leaves a host's room stays marked until the floor ends) and the open gap (call 11) can go together in phase B,
since both are the same party-floor marks.

Read-only review, Opus at xhigh, about 35 minutes. I read the whole fix diff (`git diff f3f74b7f 8cee643a`) and the code around it:
`startTowerFloor`, `settleStale`, `finishTowerFloor`, `stopTower`, `useFloorItem`, `preparePartyFloor`, `hostFloor`, `commitPartyFloor`,
`partyFloorWrite` and `newTowerRun` in tower.ts; tower-shop.ts's shop facts, refresh, sale and `carriedItems`; lobby.ts's
`takeTowerEnds`, `dropGoneItems` and `takeItemUses`; lobby-do.ts's queue and `writeTowerEnds`; `ensureSchema`; the app's `askFloor`; the
tests; the decision note (249 words); the area page; and the refresh key-size sheet. There are no `node_modules` here, so I didn't run the
suites (CI on 8cee643a: the full suite, 0 failed, 0 flaky). I ran one scratch script in Python's SQLite 3.53 for the partial index and
the query plans (below).

## Blocker

None.

## Major

None.

## Minor

**n1. A guest who leaves a host's room mid-floor (or never comes) stays on its fight until the host's floor ends: no sale and no floor of
their own meanwhile, and a line that asks them to do what they can't.** New with the fix.
`packages/server/src/tower.ts:1417` (`partyFloorWrite` returns at once for a seat with no climb of this floor, so a guest's leave
changes nothing), `:1332` (every seat but the host goes on `with`), `:1437` (guests' rolls follow the host's end); `lobby.ts:1741` (a
leave is written as it happens) and `:1760` (`dropGoneItems`: the leaver's items not yet landed are dropped from the room).
- *How it fails:* Bo joins Ann's party, which plays her solo climb. At move 6 Bo leaves (his phone rings). The room drops his Comeback
  Knight, which hadn't landed, so nothing of his is in the room any more. He opens his own climb: `startTowerFloor` answers 409 "You're
  on another floor right now. Finish or leave it first." He has already left, so he can't do either. The seal's Sell is greyed and
  refuses "Finish the floor you're playing…". Both last until Ann's party ends the floor, which can be many minutes. Then Bo's counter
  moves with Ann's end, even if he left before move 1 (a free leave, which on a copy never moves it). If Ann leaves free instead, Bo's
  counter doesn't move even though he played the floor out.
- *The cause:* the mark records who began the floor, never who is still in it, and only the host's end clears it.
- *Fix:* when the room writes a guest's end (the early return at `:1417` finds a host's row via `guestsOn` with this fight id), take them
  off `with` in a statement guarded by the fight's text, and move their counter there if their leave counts (the party's 2nd move or
  later), never at the host's end. One caveat: `writeTowerEnds` passes over a failed write, so a guest's item use that failed could still
  be queued when their end is written. Skip the take-off while an earlier queue entry of theirs is unwritten, or accept the window, since
  it needs a D1 failure and a sale in the same seconds. Test: a guest leaves at move 6 → their sale and solo start go through mid-floor;
  a guest who left free gets no roll from the host's end.
- Pre-launch, this only costs a wait. It can go with the gap in phase B.

**n2 (the gap left open, call 11). A party's START doesn't check its members' other floors, so an item can be used twice for one
payment. Bounded but real: phase B, before launch, as planned.** `tower.ts:1208` (`carriedItems` puts every member's items into the
room), `:1220-1230` (only party copies are checked), `:1293-1300` (only the host's solo row is checked); `:853-866` (`useFloorItem`:
"the item is used either way: the device has played it").
- *What isn't checked:* a member's solo climb with a floor under way. That covers every non-host member in a host plan, and every member,
  the leader included, when the plan is "climb on" (`hostFloor` isn't tried then). Copies under way are refused. A member who's marked on
  another host's floor is also unchecked, but that needs them in two rooms at once.
- *How it fails:* Bo begins a solo floor (his Knight, Bishop and Dice Block in its fight) and closes the app, which is ordinary. Later he
  joins Ann's party and they START. His three items go into the room too. The room takes each one as it lands. When Bo comes back to his
  solo floor (`under`), the device lands them again, and `useFloorItem` answers `used: false` with the piece already on the board. Both
  floors count for him (his solo climb, plus his copy or Ann's climb). The fix's new check closes the other order (a solo floor begun
  while a party floor is under way).
- *How big:* each time, up to three items get a second use (8 to 30 tickets each at phase A's prices, about one or two floors' pay). It
  happens by accident to anyone who leaves a solo floor open and then plays a party floor. To do it on purpose takes a second person or a
  second account, since a party needs two people (only an admin's bots count). One more thing: the second landing writes no use, so
  `helpedBy` reads that solo floor as unhelped, and fair play's boss guard counts it in the strongest boss and highest floor, which
  leave out floors an item helped. It costs no real money, but it affects fair play, so fix it before launch.
- *Fix without stalling a party:* leave a member's items out of the room while a floor of theirs is under way elsewhere. That's one
  condition in `carriedItems`' query (`AND NOT <floorUnderWay(user_id)>` per holder, or the same check in `preparePartyFloor`). The party
  starts, and their items stay in the floor they went into first. A refusal isn't needed, which answers the note's worry that refusing
  "would stall a party over an abandoned floor." Also make `startTowerFloor`'s check atomic: it's a read before the guarded UPDATE
  (`:589`), so a START committing in the same milliseconds slips past it. Put the same `NOT EXISTS` in the UPDATE's `WHERE`. Test: a
  member with a solo floor under way joins a START → the room's `towerItems` holds none of theirs, and the solo floor's items are used once.

## Nits

- `viewOf` (`tower.ts:413`) sends the stored fight, now with `with` (the other members' account ids), to the host's app while a host floor
  is under way. The party view already sends mates' ids, so nothing new leaks. Strip `with` in `viewOf` if account ids shouldn't travel
  beyond what the party view sends.
- The Handbook's "Once a visit you can see three more for free." is accurate only once the pool holds six items. With four (best floor
  10 in phase A) the refresh shows one new item and two of the first three. Phase B's items fix it, or say "new items".
- A guest marked on a host's floor whose room died without writing is let go only by a floor start (`startTowerFloor` → `settleStale`,
  wired in the route). The shop's sale and card never settle it, so the card stays busy until a start, or the host's own start or START,
  does. That needs a failure of ours first, so it's only worth a note.

## 1. Each finding, fixed at its cause, with a test that fails without it

- **M1:** fixed at the cause. The one row a host's floor is written on now names every other seat (`Fight.with`), and the sale's guard,
  the card's `busy` and the floor start all read it (`guestOnFloor`, `floorElsewhere`). The test sells mid-floor: 409, nothing moves. On
  f3f74b7f that sale answers 200. The sibling is closed in `startTowerFloor` and tested both ways, including a room gone (let go first).
- **m1:** fixed at the cause: the odds' floor is stored with the roll (`tower_shop.floor`, in `shopRoll`'s own insert). The server test
  picks a seed whose counters differ on floors 1 and 31 for both draws, then replaces the climb and runs a START. The counter stays the
  same, which it wouldn't on f3f74b7f. The review asked for a core test, but the floor is the server's to keep, so a server test is right.
- **m2:** "none" (core `refreshHasNew`), the server refuses it unused (409 with the card), and the button greys "No new items" in its own
  box. Tests: core, server and e2e. The sheet (`refresh-none-sheet.png`) holds at every key size.
- **m3:** guests' counters move in the host's write batch, each guarded by the floor and by their account still existing. The test
  checks one roll each, and none for an account that's gone.
- **m4:** answered from leg 0's `asset_id` and leg 1's `delta` (`opStatements` numbers the legs in the order given: item, then tickets).
  The test sends the same request naming another item, with every price doubled.
- **Call 3:** the roll is in the result's batch (`takeWithTickets`, or `takeAll` without a pay) and in a counted leave's. The test fails
  the batch, then sends the end twice: one roll. (On f3f74b7f a loss wasn't a batch, so that test fails there for that reason, but what it
  asserts is the point.)
- **Nits:** the header comment and the Handbook line are done (see the nit above about the line).

## 2. What the fixes could break (checked)

- **Old saved fights without `with`:** `fightOf` skips it, and `guestsOn` needs an array, so they aren't in the index. A host floor under
  way across the deploy has no mark for that one floor, which is fine pre-launch.
- **The mark cleared on every end:** the host's end (any outcome, a free leave too), `settleStale`, `newTowerRun` with `confirm` (the row is
  deleted) and deleting the account. When it goes while guests still play (the host left, replaced or deleted the climb), that floor
  counts for nobody, since guests have no row there. So a sale and a free landing then gain nothing over an ordinary sale. No finding.
  The guest who left is n1.
- **`tower_runs_guests`:** the SQL is valid. In SQLite 3.53, `EXPLAIN QUERY PLAN` shows all three guards (`guestOnFloor`,
  `floorUnderWay`, `floorElsewhere`'s second half) as `SCAN r USING INDEX tower_runs_guests`, before and after `ANALYZE`, and the first
  half of the busy check uses `tower_runs_user`. The CASE keeps `json_type` off text that isn't JSON, while building the index and on
  every write. The new statement changes the schema's fingerprint (`SCHEMA_VERSION`), so `schemaRun` runs the tables-and-indexes batch on
  existing databases and builds it there. This is the first JSON function in an index here. CI's local D1 (workerd) built it on the full
  suite. If production refused it, that batch and its fallback would both fail, and every request would fail at `ensureSchema`. Make the
  live check after the deploy open the tower and its shop.
- **`tower_shop.floor` NULL on existing rows:** reads as floor 1, and the download says `shopFloor: null`. v2 deals new counters at this
  deploy anyway, so the NULL adds no visible change.
- **`startTowerFloor`'s refusal, can anyone get stuck?** Not for good. Your other climb's floor: you go to it and finish or leave it (the
  app shows the line as an error and doesn't loop). A party copy or host floor whose room has gone: let go first (`lobbyGone` is wired in
  the route; tested). Right after a party floor ends there's a short block until the room's write lands (seconds). The one real wait is
  n1.
- **The solo roll in the end's batch:** a retry or a reload finds the fight cleared and goes to `resultAgain` before any batch. Two tabs at
  once: the second batch's guards see the fight cleared, so there's no second roll. `takeAll` counts a twin with the same result as taken
  (`last` matches), so both run the follow-ups, but those are idempotent (unlocks; `fairplay_bosses` is unique on `(user_id, battle)`).
  A counted leave's check includes `updated_at = now`, so a twin at another millisecond gets 409, as before.
- **The refused refresh and "No new items":** 409 with the card and `refreshed` left NULL (tested). An old app shows "New items", and a
  tap gets the line "The seal has no new items to show yet." with the card. That's fine.

## 3. The two changed tests

- **The buy race** (`tower-shop.test.ts:372`): only the Crystal Ball has `holdMax`, so sorting it last means the item bought twice can
  always be held twice. Forty floors' tickets cover any three. The race is the same as before: another tab's buy fills your hands, the
  buy is refused "Your hands are full" from the card as it is then, and the tickets are exact. The old version could pick the Crystal
  Ball for the double buy on some random ledger ids, so this also removes a hidden flake.
- **The e2e refresh** (`battle-tower.spec.ts:349`): it still proves once a visit, greyed "Refreshed" after, the same box (now across two
  visits, in the same place), and `refreshed = roll` on the server. It now runs after the buys, on draw 0, which changes nothing it
  checks. The paused test forces `refresh: "free"`, so it still proves the refresh greys because the shop is paused, not because of "none".

No guard test of Eric's rules changed. The commits carry no Co-Authored-By.
