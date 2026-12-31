Eric: 50 v 50 "needs to be razor sharp". Far less redrawing, and solo no longer waits for the bots' marks.

**What a player notices**
- **Solo 50 v 50** no longer waits for the bots' marks (1.26 s after your pick, 0.66 s on the other team's turn). It waits only for the scoring. Boss battles keep their marks' wait.
- **Smoother:** the marks lighting up no longer redraw the whole match one by one, and a pick on a computer no longer restyles the whole page.
- Nothing looks different: styles compared element by element, old build against new (home, shop, Inventory, the cut, end pages, trades).
- Online, the wait between the last pick and the move is as before.

**Measured** (one local machine, few runs)
- Solo, 4 turns: 302 redraws while scoring before, 4 to 59 after.
- Online, about 2 minutes into one game each: 992 redraws before, 260 after.
- Restyling on a computer: 104 ms a second before, 30 to 39 after.
- Solo's scoring takes about 10 ms when nothing is left to search and 2.0 to 2.3 s when your move is checked again: those turns are no faster.

**How**
- `progress.ts`: marks that arrive together are drawn together, at most 50 ms late; the reveal redraws everything.
- `:has()` rules that made the browser look over the whole page are plain classes now.

**Left out:** starting the score searches early. The independent review found that a device whose second engine went silent would leave a turn unscored, so that commit is reverted in this branch (its tree after the revert equals the one before it).

**Checks changed:** none edited or removed. New: the test files `solo-fifty-wait` (with a guard that a solo boss battle still waits) and `has-css`, 2 tests in `progress`, and a `@perf` 50 v 50 in `e2e/perf.spec.ts`.

**Reviewed** by a second helper: no findings in what is left; 8 short games on both builds, solo and online, 390 x 844 and 1366 x 768.

**Ran** on b0e4c7e50: all of `packages/app`, `server` and `core` (10,544 tests), the typecheck, the perf test on phone and computer. The whole suite runs here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
