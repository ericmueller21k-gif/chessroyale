## Tower shop v2, phase C: the Crystal Ball and best-move tickets

**What changed** (calls: `docs/decisions/2026-12-07-tower-shop-v2-crystal.md`; battle-tower.md, "The Crystal Ball and best moves"):
- **Phase B's leftover (first commit).** A party's kick marked nothing: `revokePartyMember` deleted the admit, so a never-came member got no
  end (their used start item never came back, their copy's fight stayed set). The admit is now marked `revoked` (its pass refused) and kept.
- **The Crystal Ball** is for sale. From the God King's menu on your turn, before your pick, it shows the engine's 3 best moves with the
  50 v 50 power-up's arrows and numbers. The server spends it first: solo asks `/api/tower/item/use` with the board's ply (server
  `useCrystalBall`, the ply kept as the spend's ledger source; the same ply again yes, any other no); a party's room uses it on the `item`
  message and answers only that member (`crystal`, a new server message). No power-up is spent and the turn isn't dealt again.
- **Helped moves:** only that player's move that turn (chess `helpedOn`); not a power turn. One goes into a floor, so a device sending 50
  gets 1; `TOWER_SHOP.helpedMax: 3` caps the runner whatever the list holds. Boss records gain `items` and `helps` (two columns).
- **Best-move tickets:** chess `tower-best.ts` (the design's four rules, gap 0.10). The runner counts each person's as a tower turn ends
  (`MatchState.bestMoves`, at most 3; never a power turn, the God King's move or a helped move). They're paid in the floor's ticket op, once
  and only on a win: solo's result sends `bestMoves`, a party's won ends carry `best`. Calibrated once: the bank gives the design's 120 of 960.

**Player-visible:** the menu's Crystal Ball row ("Shows the 3 best moves.", then "Used on this floor."), its arrows and "⚡ Top 3"; on a won
floor with best moves, under the tickets' count, "2 of them came from best moves." (that floor only, there from the start). Handbook: best
moves and the Crystal Ball. Key sizes: `notes/assets/tower-shop-v2/crystal-{menu,lines,result}-sheet.png` (README there): every row and line
whole, the result's button on screen at every size (360 × 640: it ends at 576).

**Tests:** chess `tower-best.test.ts` (the rules, the bank calibration, the runner's count, the cap with five balls listed), server
`tower-crystal.test.ts` (the ask, then 50 more on other plies; the boss record; best moves paid once and capped; a party's ball told to its
user alone, once, never after their pick; each member's best moves paid), `tower-items.test.ts` (the kicked never-came member), app
`tower-item.test.ts`, e2e "the Crystal Ball" (green locally on the phone). Local: core, chess tower, server, app and anticheat suites green.

**Checks changed (old → new):**
- core `tower-shop.test.ts` "for sale": the Crystal Ball is for sale (was Coming soon). Server `tower-shop.test.ts` "only what's built":
  Spyglass, Cleanse and Second Stand (was those and the Crystal Ball).
- server `account-data.test.ts`: `fairplay_bosses` pins `items helps` too (erased with the account and left out of the download, as before).
- app `engine-move.test.ts`: the floor's `done` also gets its best-move count (`"won", 1` → `"won", 1, 0`).
- No guard test of Eric's rules changed.

**Note:** an early commit replaced main's unrelated `packages/chess/test/best-move.test.ts` (the judge's) by a same-named file; it's back
as it was, so the final diff doesn't touch it. Lane: full (fair play, stored data, a protocol message, tickets). Effort xhigh.
