# Everything around the board 7 px from it: Squads, the two boards and the Hidden Boss's four boards (2 of 3)

Branch `claude/board-edges-2`, on top of part 1 (#1962). Eric: everything around the board should "be that same distance from the board", flush with its edges.

**What a player sees**
- **Squads:** the words over the board stand 7 px from it, and its rows are as wide as it is. The pieces taken stand under the board on phones, upright tablets and at 900 px, and beside the arrows on wider computers.
- **Two boards:** each board has its own pieces taken under it. The God King's words never cover them.
- **The Hidden Boss's four boards:** pieces taken as in other boss fights. On a computer the big board stays centered at three quarters of the square, and the small ones grow (104 to 128 px at 1366, 160 to 200 at 1920). The name of a teammate's board you watch stands right over the big board. Where the pieces stand beside the arrows (768, 1024, 1366, 1920), the row under the big board is as wide as it is. The small boards' names are whole up to 16 letters, except at 360, where 14 fit; at 900 they are 11 to 13 px instead of 7.6.
- **Board sizes, old → new:** Squads' final 244 → 236 at 360. Pairs 692 → 684 at 768. Two boards 408 → 400 at 768, 416 → 408 at 1366, 688 → 672 at 1920. The Hidden Boss's grows by 4 to 12 px on phones and tablets.

**Calls made**
- At 360, Relay's and the final's arrows keep the screen's width: the clocks don't fit a 240 px board.
- On laptops a mercenary's clock shows the chip without its word; hovering over it says what it does.
- In a short window the way back from a teammate's board says "Back" alone. In the Hidden Boss's narrower row a board that's over says its result alone ("Lost: resigned.") where "Your board:" doesn't fit; "Freestyle" shows where there is room.
- Shorter words so that row fits every language: Portuguese "He's thinking…", and "All four boards won!" in Portuguese, French and Russian.
- The small boards' names keep their 10 px letters on phones and upright tablets: at 11 px fewer names fit.

**Changed checks (old → new)**
- `e2e/recluse.spec.ts`, phase 2 on a computer: the watched board's name is under the small boards' feet → it is over the big board and overlaps no small board, heart, name or clock (the director's OK).
- `e2e/two-boards.spec.ts`: the God King's words cover no button, word or board → nor the pieces taken (stricter; it caught a real fault at 360 and 390, fixed here).
- `e2e/board-edges.spec.ts`: five new screens, and a new test: a 16-letter name on each teammate's board is whole, 11 px or more, and clear of everything, the small boards' names are whole past 360, and a tap beside it still opens the small board. Its shared `look` leaves out the board's outline and measures Squads' words without their tails.
- `e2e/squads-mercenary.spec.ts`: also checks the Time chip button's hover text.
- No guard's number changed.

**Stills**: branch `stills/board-edges-2`, `stills/` (before left, after right; every key size dark, 390 and 1366 light).

**Lane**: targeted. `HistoryNav.tsx`, `BossDock.tsx` and `speech-place.ts` are shared parts, so CI runs every spec.
**Ran**: on 75f8d54ff: the typecheck and squads-mercenary whole on a phone (5 passed, 1 for computers skipped). On 11b0457ef: the typecheck; all of app, core and server's unit tests (10,357 passed); recluse and hidden-boss-room whole and the edges of two boards and the Hidden Boss (23 passed, 1 failed). On 29d057bb1: the two boards' match, sizes and money tests. On be39e2cd8: Squads' edges and squads-three-boards. Earlier on the branch: squads-play and my edges with GitHub's letters. battle-tower-shared, bramble-whole and match-screen on fb3b4a2b9: 34 passed, 8 failed.
**Failing, all from part 1** (the same on f5682f46f alone): recluse's four cut lines at 360, and those 8. To run again once part 1 is on main
**Not run**: the frame rate (the frame loop and the board's drawing aren't touched) and the rest of the suite.

Decision note: `docs/decisions/2026-12-30-board-edges.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjCjBYS82UfCqijX2
