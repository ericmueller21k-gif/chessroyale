## 1 v 1 detection: top players and part-timers

Eric, Dec 1: "we can't claim that we're good at flagging for cheaters if we can't actually do it, and it needs to be quick." Full lane.
Numbers: `reports/fairplay-duel.md` (one run at this setting); decision: `docs/decisions/2026-12-01-duel-detection-top.md`.

**Honest numbers first (held out: Stockfish's limited strength), reviewed within 30 games per 1,000:**
- Steady 1500-2100: **9.0** (unchanged; the worst kind 13.3). Improvers 35.0 and 76.7, returning 81.7 (#1120: 35.0, 76.7, 83.3).
- Past Maia's range, settled: 2400 5.0, 2500 0, 2600 0, 2700 0, 2800 1.7 (#1120: 2400 5.0, 2700 0); at watch 10-60 (#1120: 85, 47).
- New accounts seeded high: 2400 on 2200 **20.0**, 2700 on 2400 8.3, 2800 on 2500 3.3 (#1120: 13.3, 10.0). The 20.0 is all through
  the in-range rules, which this PR doesn't change; a second draw of the same kinds gave 11.7 and 11.7.
- The engine server checks about half a game per honest top player per 30 games.

**Engine users on every move past the range, reviewed after 1 / 2 / 3 / 5 / 10 games:** 2400 0 / 6 / 26 / 77 / 99%; 2500 0 / 8 / 34 /
70 / 100%; 2600 0 / 5 / 28 / 75 / 100%; 2700 0 / 4 / 26 / 73 / 98% (#1120 at 2400: 3 / 3 / 3 / 6 / 7%, 13% within 30). About 3
server-checked games before the review; a cheater faster than the server (about 2.5 sides a day for 1 v 1) waits days, not games.

**What changed**
- Past Maia's range, each run of the newest games there (1, 2, 3, 5, 10 in a row, agreed moves together) has its own bar
  (`FAIRPLAY.duel.above`: `review` on the devices' numbers, `server` when the engine server checked every game, `watch`), set on
  held-out people at 2400-2800. It replaces `fast.above` (one game, 16) and the one-game watch from `fast.one`.
- At watch there, the newest 2 of those games go to the engine server first (`deepFirst`, tier 0, as new games already do).
- A game the engine server checked reads the engine user's chances against its search (`cheatServer`), everywhere: emulated on the
  bank (`fairplay-duel-deep.ts`, `packages/sim/data/fairplay-duel-deep.json.gz`), engine users are near its best 86% of the time
  against the devices' 76%, and held-out people read lower.
- Part-timers: nothing added. Long windows, a stronger person as the null, each game's share and its spread, and critical-moment
  selectivity don't separate 20-30% from held-out people (the report's "Part-timers"). Anchor, look-back and climb unchanged.
- The case page and reviewer's brief show the run (`signals.aboveRun`); the area page is updated. Handbook and privacy lines stay true.

**Caveat:** the emulated server and the sim's cheater are both Stockfish's full network, so the catch past the range is optimistic.

**Changed checks (old → new):** core `duel-fairplay.test.ts` "past Maia's range (V2): one game's bars only…" → "their own bars, a run
of the newest games…" (review at `above.review`, watch with `deepFirst`, the server's bars, a mixed run, a short game passed over,
part-time past the range now reviewed by a longer run); new: `cheatServer`. Server `fairplay-duel-detection.test.ts` V2: "one game
reviews from fast.above" → "from its own bar"; new: "past Maia's range at watch: the game goes to the engine server first…".
Tests: core and server duel suites, typecheck; `e2e/fairplay.spec.ts` locally (below).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXzWejER1GBfLUEyT
