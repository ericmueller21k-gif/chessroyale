Eric: 50 v 50 "needs to be razor sharp".

**What a player notices**
- The move usually plays right after the last pick. It could wait up to 2 s online, on the turns the scoring device had searches left to make.
- Solo 50 v 50 no longer waits for the bots' marks (at least 1.26 s after your pick, 0.66 s on the other team's turn). Boss battles keep theirs.
- Smoother on a computer: a turn's end redraws the match about 16 times instead of about 100, and a pick no longer restyles the whole page.
- Nothing looks different: styles compared element by element, old build against new (home, shop, inventory, the cut, end pages, trades).

**Measured** (one local machine, few runs)
- Online, 1366 x 768, one 3.6 min game per build, your turns, last pick to reveal: 61 to 2,091 ms before, 300 ms at most after (10 turns each).
- Solo, 4 turns: redraws while scoring 302 before, 16 to 54 after; restyling on a computer 104 ms a second before, 30 to 39 after.
- Solo still waits about 2 s when you pick a move no bot picked and the engine doesn't rank near the top: that move needs its own search.

**The last commit (early score searches): full lane, on its own, can be dropped**
- Once the bots have picked, the device that scores starts the same searches on its second engine. A result is reused only for the same position, moves and nodes, so no score changes (tested with the real engine).
- The scoring device changes or drops: the results live on that device only; the next one searches as before.
- The second engine fails during a search: the first engine makes that search itself (tested).
- A bot's pick changes, or a person takes a seat: a search is reused only if its moves are still exactly the same.
- No message or drawing was added or moved. One engine: unchanged. A device starts one fewer than its cores, up to 4, so most phones get this too.
- Classic, raids and bosses score exactly as before.

**Checks changed:** none edited or removed. New: `solo-fifty-wait`, `has-css` and `score-cache` test files, 3 tests in `host-score`, 2 in `progress`, and a `@perf` 50 v 50 in `e2e/perf.spec.ts`.

**Ran:** all of `packages/app`, `server` and `core` and the chess tests near the change (631 files, 10,567 tests, all pass), the typecheck, the new perf test (phone and computer). Screens looked at in all 8 sizes: nothing changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
