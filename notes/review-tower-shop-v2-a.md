# Independent review: PR #1316, tower shop v2 phase A (the shop's rules), head f3f74b7f

**Verdict: MERGE AFTER FIXES** (no blocker; one major, a small server change). The minors can go in the same PR or follow in phase B.

Read-only review, Opus at xhigh, about 45 minutes. I read the whole core and server diff (core `settings.ts` and `tower-shop.ts`, server
`tower-shop.ts` in full, `tower.ts`'s changes plus `newTowerRun`, `startTowerFloor`, `settleStale`, `preparePartyFloor`, `hostFloor`,
`commitPartyFloor` and `partyFloorWrite`, and `lobby-do.ts`/`lobby.ts`'s item uses), the app's `tower.ts`, `TowerShop.tsx`, `BossDock.tsx`
and CSS, the tests' names and the party and sell tests in full, the decision note, the PR body, the design and the four key-size sheets.
I didn't run the suites: there are no `node_modules` here. I ran one scratch script that re-implements `shopStock` to measure m1 (below).
CI on the head: `check` and `unit` green, `full-e2e` label on, the 15 e2e shards still running when I finished.

What holds (checked, no finding): the buy's own statement checks the tickets, hold 3, `holdMax` (the Crystal Ball's own condition), the
counter's `roll` and `draw`, and no used item mid-floor, so two taps or two tabs can't overspend or overfill. A buy is refused unless the
item is on the counter as read, so `ready: false` and locked items are refused by the server too. The refresh is one guarded statement
per roll. The roll-0 upsert and the `refreshed IS NOT roll` guard are right, and a retry answers 200 with the card. The client can't
pick `draw`: the buy's `counterIs` reads the stored `refreshed`. Selling pays `floor(price / 2)` once per request and is refused while
any open run of yours has a floor under way. The new ticket base reaches both paying paths (solo `takeWithTickets`, party `payTickets`,
both through `ticketsOp` → `floorTickets`), each once by its op key. The result screen's party line reads the same `floorTickets`. The
roll moves on a solo win, loss or draw, a counted leave, and a party copy's end (in the write's batch, guarded, so the room's retry never
moves it twice), and never on a free leave or a stale party floor let go. Every held item goes into the floor, one of each, as
`Fight.items` with a use op per item. A free leave gives back every used item but a rolled Dice Block, all in the leave's own batch.
Old saved floors still read: `fightOf` turns `item` into `items`, `usedOf` takes `used: true`, the app's `readKept` takes `true` or a
list, and an old app's `useItem` with no `item` still works. The `refreshed` column comes in through `TOWER_COLUMNS` (existing rows read
NULL, so draw 0). The download says it (`shopRefreshed`), deleting the account deletes the row, and a guest's sign-in keeps the
account's own roll and refresh.

## Blocker

None.

## Major

**M1. In a host's party, a guest can sell an item mid-floor that's already in the room: the item still lands for free, and the seal pays half.**
`packages/server/src/tower-shop.ts:214` (`floorUnderWay`, the sale's only "floor under way" check), `:527` (the sale's guard);
`packages/server/src/tower.ts:1151` (every seat's items go into the room), `:1269-1282` (a host's party writes the fight to the host's
solo run only), `:1352-1356` (nothing is written for the other seats); `packages/server/src/lobby-do.ts:1099` (the room's use runs after
the landing and takes nothing when none is held).
- *How it fails:* Bo joins Ann's party. Ann has an open solo climb, so the party plays it (the `host` plan). Bo holds a Comeback Knight
  (22). `preparePartyFloor` puts Bo's Knight in the room's `towerItems`, but `commitPartyFloor` sets `fight` only on Ann's row, so Bo
  has no open run with a floor under way. Mid-floor, from a second tab or phone, Bo opens the seal and sells the Knight: `floorUnderWay`
  is false, so he's paid 11 and holds none. The Knight then lands in the room, which reads `settings.towerItems` from the START, and
  the room's `useTowerItem` is refused (`n > 0` fails), so nothing is taken. Bo paid 22, got 11 back, and his Knight still landed. Buying
  again and selling mid-floor each time, every item costs him half its price. It's new with selling: on main, a held item could only be
  used, never cashed out mid-floor.
- *The cause:* a floor reads what you hold as it begins, and nothing holds those items until they land. Selling is the first way out of
  `tower_items` that doesn't wait for a floor to end, and its busy check sees only your own `tower_runs`. The same cause has an older,
  smaller sibling (pre-existing since step 2, not this PR's): a solo floor can begin while a party floor of yours is under way
  (`startTowerFloor` checks only the solo row), so the same items go into both. Whichever landing comes second is free, and v2's three
  items a floor make that bigger.
- *Fix (smallest):* in the host plan, put the seats whose items went in on the host's fight (e.g. `Fight.with: string[]`, only when
  `towerItems` has a non-host holder), and have the sale's busy check look for it too:
  `... OR EXISTS (SELECT 1 FROM tower_runs r, json_each(CASE WHEN json_valid(r.fight) THEN r.fight ELSE '{}' END, '$.with') w WHERE r.status = 'open' AND w.value = ?)`.
  The host's `fight` is cleared by `partyFloorWrite` and `settleStale` as now, so the mark goes with it. Test: a host's party with a
  guest holding an item; the guest's sale mid-floor gets 409 "Finish the floor you're playing…", and goes through after the floor's
  end. Using the same check in `startTowerFloor` (a solo floor refused while you're in a party floor) closes the sibling too. That part
  is optional here and could go to a follow-up.

## Minor

**m1. The counter re-deals with no floor ended when your deepest open climb's floor changes, so it isn't fixed by roll and draw alone.**
`packages/server/src/tower-shop.ts:336` and `:356` (`floor` = `MAX(floor)` of your open runs), core `tower-shop.ts:106-120`.
- *How it fails:* the weights scale with `floor`, which moves with no floor ending in two ways. Replacing a climb (`newTowerRun` with
  `confirm`) takes a floor-30 climb to 1 (no open run). A party's START (`commitPartyFloor`) moves copies to the party's floor or makes
  new ones. Each time, the same seed, roll and draw deal a different counter, and the refresh's draw re-deals too. My scratch
  re-implementation of `shopStock` (not committed) measured how many accounts' counters change for the same
  seed, roll and draw. Going from floor 30 to 1: 10% with phase A's four items, 48% with all twenty. Going from 40 to 35: 1.5% and 8%.
  It's no cheap exploit, since you have to give up a climb or move a party's copies. But it breaks `shopStock`'s own promise ("the same items until the next floor ends") and the
  brief's "can't be re-rolled", and a player sees a different counter after a party START with no visit in between. A buy from the old card is
  refused "The shop has new items", which is safe.
- *Fix:* keep the weights' floor with the roll. `shopRoll` writes it into `tower_shop.floor` as the roll moves (one more TOWER_COLUMNS
  column). Or, with no new column, scale by `best` (it rises only on a won floor, which moves the roll too). The second departs a little
  from the design's "the floor you play next", so it's the director's call. A core test: the same seed, roll and draw with two `floor`
  values give the same counter.

**m2. Until phase B, the refresh does nothing for every player under best floor 10, and their counter never changes.**
`packages/core/src/tower-shop.ts:80` (`shopPool`: only `ready` items), `:119`; `packages/app/src/town/TowerShop.tsx:198`.
- *How it fails:* four items are built. A best floor of 0 to 4 leaves a pool of one (the Extra Pawn), and 5 to 9 a pool of three (the
  Pawn, the Bishop and the Dice Block, now unlocked after floor 5). So the counter is the same every visit, and "New items FREE" shows
  the same items again before greying "Refreshed". The foot says "More items unlock as you climb.", but the counter still never changes.
  Players with a best of 3 or 4 also lose the Dice Block that main shows them, since its unlock moved from 3 to 5 as designed.
- *On the call the brief asks about* ("a new player sees the Extra Pawn alone until phase B"): it breaks no Eric rule. The slots keep
  their size and show empty. A not-yet-built item isn't a button hidden behind a tap. But it departs from the approved design's build
  table, row 3a: "Only the built items are for sale, and the rest are 'Coming soon'". The build brief's "don't show (a flag a row)"
  overrode it, which is the director's call. It's fine if phase B ships before Eric's next tower playtest. If not, grey the refresh when
  it can't show anything new: the server answers `refresh: "none"` when the pool has no item outside the first draw, and the button
  reads "No new items" (nothing hidden). Or take row 3a as written and let unbuilt, unlocked items take slots greyed "Coming soon". The
  server already refuses those, since `itemState` returns `soon`.

**m3. A host's party guests never get a new counter from party floors.**
`packages/server/src/tower.ts:1352-1356`. `partyFloorWrite` returns early for a seat with no copy, so its `shopRoll` never runs. A guest
who plays ten floors in a friend's climb keeps one counter and one used refresh throughout, against the design's "a visit is between
floors". They earn no tickets there either (pre-existing, on purpose), so it's low stakes. Fix: if M1 adds `Fight.with`, the room can
roll each guest's counter in the host's write batch with the same guard. Or record that guests' counters move only with their own floors.

**m4. A sale sent again answers with the item and price in the new request, not what was sold.**
`packages/server/src/tower-shop.ts:519-520`. The `made` branch answers `sold: body.item` and `sellPrice` of today's price. The same
`request` with another item, or a price tuned in between, answers "The seal paid you 14 tickets for Dice Block" for a sale of an Extra
Pawn that paid 4. Nothing moves, so only the words are wrong. Fix: read leg 0's `asset_id` and leg 1's `delta` from the ledger, as the
buy does (`:447`).

**m5. Sell and "Your items" are new UI that wasn't in Eric's approved mockups.**
`TowerShop.tsx:136` and the Buy box's Sell swap; `tower.css:1437` and `:1445`. The design only says the seal buys back "from the
counter". The helper's layout works at every key size (`sell-sheet.png`), with no shift: Sell takes Buy's box, and the three places
keep their size, dashed when empty. But Eric hasn't seen it. The places are 36 px with a 10 px "Your items" label on the counter's
wood, smaller than the shelf's slots, on a 360 px phone. Send Eric `sell-sheet.png` with the merge note so he can redirect early.

## Nits

- `TowerShop.tsx:39`: the header comment still says a greyed item shows "Coming soon" or "Unlocks after floor 5". Neither shows now.
- Handbook (`content.ts`): "Once a visit you can trade them for three more for free." "Trade" reads as giving something up. "Once a
  visit you can see three more for free" says it plainly. It's also not true until the pool has six items (m2).
- `usedMidFloor` refuses a buy for the rest of a floor once a Dice Block has rolled, though a rolled one is never given back. That's
  harmless and older than this PR.

## The helper's calls (decision note)

1. Unbuilt items never show: see m2. Following the build brief is fine, but it departs from design row 3a.
2. "Floor" is the deepest open climb's, else 1: see m1, which is the one way this goes wrong.
3. The solo roll moves after the result's write, not in its batch: acceptable. Putting `shopRoll(userId, now, underWay(row))` in the
   result's batch, as the party write does, would be both simpler and exact, if the author wants it.
4. The refresh fills from the first three when the pool is under six: fine, and needed. It's also the cause of m2's dead button.
5. A sale pays half today's price, not half what you paid: acceptable pre-launch and recorded. A price cut pays less than half what was
   paid. A Dice Block bought on main at 30 sells for 14 after this deploy.
6. No selling mid-floor: right. M1 is the one hole in it.
7. Items go in cheapest first, and the God King's menu lists them that way rather than in buy order: it departs from the design's "in
   the order you bought them". Harmless and recorded. Buy order would need a stored time per item.
8. Fair play records one item a floor: fine. Any item marks the floor helped, which is the conservative side, and phase C records them all.
9. A floor begun before the deploy loses its give-back on a free leave: acceptable pre-launch.
10. Slow Start, Cleanse and Extra Life aren't in phase B's list: agree that B should build them, or the catalog keeps three items that
    never show.

No guard test of Eric's rules changed. The PR body lists the checks it changed. The commits carry no Co-Authored-By.
