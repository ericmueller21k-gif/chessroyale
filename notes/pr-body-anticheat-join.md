HunChess AntiCheat: four reviewed pieces in one. Each was reviewed on its own ("ship"); this PR joins them.

**What changes**
1. **The full file** (logged only). The case page shows what every check says of a player's stored games, added up. Made when two different people report a player for cheating, when a case reaches review or the pool, when 1 v 1 reaches watch, or by the page's button. New table `fairplay_files`; nothing reads it to decide.
2. **Quick moves** (logged only). Our residents' program also prices moves made within 3 seconds at a level 800 lower, for a later check. About 1 second more a side. Needs the program on the host updated.
3. **50 v 50's room record.** What everybody else picked in a position says how hard it was. A player's newest 30 matches are read against that. At its bar it opens a watch and can do nothing more: no review, no pool, no held prize, no deep check. New stored data with each pick (no names, no ids), deleted with the moves.
4. **1 v 1, live rules.**
   - A review stands only if the moves after each game's first four counted ones point to an engine by themselves; otherwise it's a watch.
   - A pooled player gets out once their pool games say a person, 7 to 1, over 4 games and 30 moves, or after ten long clean games as before.
   - After 20 pool games with neither, a person looks.

**Measured for 4:** honest real players reviewed, 0 of 576. In the pool simulation, honest players out within 10 pool games: 22 of 97 (before: 0 of 86). Players who kept using an engine and were freed: 1 of 39 (before: 0 of 38). The guard was picked on these same players, so new people have to confirm it.

**What a player sees:** one line of the privacy page ("players at your level and below") and its date.

**Where the pieces met:** a room-record watch no longer moves a player's waiting 1 v 1 games up the deep check's queue, and a watch by anything else on that case does. One new test. All of it: `notes/patches/full-file/JOIN.md` on `claude/director-notes`.

**Changed checks (old → new)**
- `account-data.test.ts`: the pinned columns gain `fairplay_files`.
- `fairplay-lobby.test.ts`: a stored pick also has `room` and `rated`.
- `decide.test.ts`: release after ten solid games → on games that say a person, or ten long clean ones; short games passed over → they count; "switches it off once pooled" → out by the ten long games, not the sums; the lock's planted moves → past the first four.
- `fairplay-duel-detection.test.ts`: release after exactly 10 games → 4 to 20; games four days apart → nine; the short-games check → the look after 20 games; the slow total's moves → past the first four.
- `engine-pool.test.ts`: the heading and the digest line name the games too.

New test files: `full-file`, `plain-answers`, `quick-moves`, `room-record`, `fairplay-file`, `room-watch`. No check guarding a rule in `docs/rules/eric.md` changed.

**Tests:** typecheck and the whole unit suite (13,771 passed, 6 skipped) on add33f1ee; only the room record's note changed after it. An independent review of the joining says ship; its three findings are older than the join and go in the next PR. Not run: any e2e, and the program on the real host.

**Lane:** full (`full-e2e`). Decisions, all 2027-01-01: full-file, plain-answers, quick-move-prices, room-record, duel-pool-rules.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs3axvKCT5PbJUkcMH
