## Tower shop v2, phase B: the items' effects, and the party floor's marks

**What changed** (calls: `docs/decisions/2026-12-07-tower-shop-v2-items.md`; battle-tower.md, "v2's items"):
- **The delta review's marks (first commit).** n2: a party's START carries no items of a member whose floor is under way elsewhere, its
  commit refuses if one began since the plan, and `startTowerFloor`'s check is in its own UPDATE. n1: a guest's end takes them off the
  host's `with` and moves their counter if it counts, after any item use of theirs the room still owes. `viewOf` drops `with`.
- **Twelve items built and for sale:** the Pawn Pair, Reserve Rook and Queen's Return (step 2's code; the queen only on a square nothing
  attacks and from which it attacks nothing); from the God King's menu, Extra Time, Lullaby, Hush, Extra Strike, Freeze and Roadblock
  (once a floor, on your turn, the turn dealt again as after a roll; Freeze and Roadblock pick the bosses' best move as their step and
  bind through the Dice Block's marks); at the floor's start, Slow Start and Sleepy Bosses; Extra Life, a life for your open solo climb.
- **Not built (still `ready: false`):** Spyglass and Cleanse need each boss's kit to say when his powers come and what Cleanse clears
  (the design's boss-lane step 3f). **Second Stand needs Eric:** a tower floor never calls the Last Stand ("no save in tower", Nov 19).
- Protocol: a party member's `{t: "item", key, item}`. Stored data: a climb's `met.extra` (lives bought); no migration.

**Player-visible:** the menu's rows for the new items, live or greyed with why; a lettered token per item in the top line, lit once
used; a striped barrier on Roadblock's square until the move it bars; Freeze's ice as the Dice Block's; with an Extra Life, three hearts
in the two's room; Extra Life's card says "Start a climb first", "Finish your floor first" or "One a climb"; the Handbook's shop
section names the new kinds. Key sizes: `notes/assets/tower-shop-v2/items-sheet.png` and `items-board-360.png` (README there).

**Tests:** chess `tower-items.test.ts` (the new pieces; all three against every tower boss with powers through the kit),
`tower-uses.test.ts` (every menu and start item against every tower boss with powers), server `tower-shop.test.ts` (n1, n2, Extra
Life), `tower-dice.test.ts` (a party's `item` message), e2e "v2's items". Local: core, chess, server, app and anticheat unit suites
green; battle-tower.spec's shop, piece-item, Dice Block and v2 checks green on the phone.

**Checks changed (old → new):**
- the kit's `never` (boss-kit-lib): the piece items' step may be due again once the match has moved on (v2 carries three; the Pawn
  Pair lands twice), as a timed step's was.
- e2e "the seal's shop" and "the seal's shop v2": the counter's items are any unlocked from the start (was: the Extra Pawn alone), and
  the refresh is live from the start (was: "No new items" first; it can't come for a new player now, the unit tests keep it).
- server `tower-shop.test.ts`: "refused, with the card…" reads the off-counter item at the buy's best floor (a flake by ledger id);
  "only what's built shows" and "m2" name this build or phase A's four. `tower-dice.test.ts` seal hint: the counter turned by an
  upsert (it found the Dice Block at roll 0 by luck). Core shop tests: phase A's four by name; app `tower.test.ts`: up to 3 lives.
- No guard test of Eric's rules changed.

Lane: full (tickets, items, fair play, protocol). Effort xhigh.
