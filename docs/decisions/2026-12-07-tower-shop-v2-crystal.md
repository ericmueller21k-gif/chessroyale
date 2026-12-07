# Tower shop v2, phase C: the Crystal Ball and best-move tickets (Dec 7)

Per the design; details in battle-tower.md and fairplay.md.

1. **The server spends the ball before any line shows.** Solo asks `POST /api/tower/item/use` with the board's ply; the spend's ledger
   source keeps the ply (`tower:<fight>@<ply>`), so a retry of that ply answers yes again and any other ply no.
2. **One helped move a floor in play.** One ball is held and one goes into a floor, so a device sending 50 gets 1. `helpedMax: 3` is the
   runner's guard: a list with more copies stops at 3 (tested).
3. **A helped move isn't a power turn.** The turn isn't dealt again; only its user's move is left out, so other members' moves still count.
4. **The runner counts best moves** as each tower turn finishes (solo and the room alike), at most 3, paid in the floor's ticket op: once,
   and only with a win. Solo sends its count with the result.
5. **Calibrated once:** at a gap of 0.10 the rules pick the design's 120 of 960 bank positions (a unit test).
6. **The result's line** shows only on a floor with best moves, known before the screen draws.
7. **The boss record** keeps every item (`items`) and the helped moves (`helps`); `item` stays the guard's mark.
8. **Phase B's leftover:** a kick marks the admit revoked instead of deleting it, so a never-came member's end is still written.
