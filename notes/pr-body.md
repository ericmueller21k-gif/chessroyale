- **Back into the Battle Tower with no wait (Dec 9, Eric's design).** While a floor's result shows, its floor room and the lobby
  load quietly, a slice a frame (`town/tower-ahead.ts`); "Back to the Battle Tower" then opens the room with no card, and the lobby
  below it too. Rooms not loaded yet (a reload mid-floor, a friend's party): the town's same loading card, its own lines ("Saving your
  floor…", "Opening floor 3…", "Drawing the room…"), for what's left. A room opened straight in shows only once its frames settle
  (its shader and first draws under the black or the card). The town is never loaded in the background; walking out of the tower's
  door shows the town's own card and loads it then (unchanged). The last-spot entry uses the card too.
- **Result screen, phone 4x (8 s from the result, 2 runs each):** with the quiet load, frames over 50 ms 1 and 1, without 3 and 2
  (the result's own start, the match's worker). A cold art module (tower art not yet built on the page) cost one 0.5 s frame at 4x, so
  the quiet load skips those (`artLoaded`) and the card covers them.
- **`/town?report`: "After the card"**: each card's 5 longest frames in its next 10 s and every shader program linked after it: what
  Eric sends from his PC (ANGLE's D3D11 compiles never show on our software GPU). The 3D warm-up compiles with `compileAsync`.
- Sheet: the card in every key size (`card-key-sizes.png`, off the branch: in commit 32b3fc014 for claude/director-notes).
- **Checks changed (old -> new), `battle-tower.spec.ts`:** first test: after floor 1's Back, new: `__towerAhead` done, no card, no
  program linked once the room shows; after floor 3's Back and down to the lobby, the same. Free-leave test: new at its end: out of
  the lobby's door, the town's card up and down once with its lines, then the street (a guard: it held before too). The first
  test's new checks fail before the change (no quiet load: `__towerAhead` never done). Unit: `town-frame-report.test.ts` +2. Nothing removed.
- Ran: typecheck; unit (frame report, load steps, world engine); those two tests (phone); `@perf` "Chess Town" x6 (phone, green).
