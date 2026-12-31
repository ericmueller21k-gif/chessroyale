# Everything around the board 7 px from it: Squads, the two boards and the Hidden Boss's four boards (2 of 3)

Branch `claude/board-edges-2`, on top of part 1 (#1962). Eric: everything around the board should "be that same distance from the board", flush with its edges.

**What a player sees**
- **Squads:** the words over the board stand 7 px from it, and its rows are as wide as it is. The pieces taken stand under the board on phones, upright tablets and at 900 px, and beside the arrows on wider computers.
- **Two boards:** each board has its own pieces taken under it. The God King's words never cover them.
- **The Hidden Boss's four boards:** pieces taken as in other boss fights. On a computer the big board stays centered at three quarters of the square, and the small ones grow (104 to 128 px at 1366, 160 to 200 at 1920). The name of a teammate's board you watch stands right over the big board. On phones more of the small boards' names fit.
- **Board sizes, old → new:** Squads' final 244 → 236 at 360. Pairs 692 → 684 at 768. Two boards 408 → 400 at 768, 416 → 408 at 1366, 688 → 672 at 1920. The Hidden Boss's grows by 4 to 12 px on phones and tablets.

**Calls made**
- At 360, Relay's and the final's arrows keep the screen's width: the clocks don't fit a 240 px board.
- On laptops a mercenary's clock shows the chip without its word.
- In a short window the way back from a teammate's board says "Back" alone.

**Changed checks (old → new)**
- `e2e/recluse.spec.ts`, phase 2 on a computer: the watched board's name is under the small boards' feet → it is over the big board and overlaps no small board, heart, name or clock (the director's OK).
- `e2e/two-boards.spec.ts`: the God King's words cover no button, word or board → nor the pieces taken (stricter; it caught a real fault at 360 and 390, fixed here).
- `e2e/board-edges.spec.ts`: five new screens, and a new test: a 16-letter name on each teammate's board is whole, 11 px or more, and clear of everything, and a tap beside it still opens the small board. Its shared `look` leaves out the board's outline and measures Squads' words without their tails.
- No guard's number changed.

**Stills**: branch `stills/board-edges-2`, `stills/` (before left, after right; every key size dark, 390 and 1366 light).

**Lane**: targeted. `HistoryNav.tsx`, `BossDock.tsx` and `speech-place.ts` are shared parts, so CI runs every spec.
**Ran**: on 29d057bb1: the typecheck; all of app, core and server's unit tests (10,357 passed); recluse and hidden-boss-room whole (25 passed, 1 failed), the two boards' match, sizes and money tests, and the two boards' and the Hidden Boss's edges (31 passed). On be39e2cd8, before the God King's words moved: Squads' edges and squads-three-boards. Earlier on the branch: squads-play, squads-mercenary, and my edges with GitHub's letters. battle-tower-shared, bramble-whole and match-screen on fb3b4a2b9: 34 passed, 8 failed.
**Failing, all from part 1** (the same on f5682f46f alone): recluse's four cut lines at 360, and those 8. To run again once part 1 is on main
**Not run**: the frame rate (the frame loop and the board's drawing aren't touched) and the rest of the suite.

Decision note: `docs/decisions/2026-12-30-board-edges.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjCjBYS82UfCqijX2
