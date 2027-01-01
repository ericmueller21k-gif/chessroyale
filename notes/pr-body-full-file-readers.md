Fair play: the join review's three findings, and three more checks on trial in the full file.

Follows #2015.

**Live rules (the review's findings, all older than #2015)**
- **Pool matches nobody had read.** When 1 v 1 releases a player from the pool, their crowd matches that still wait for the deep check now count once they're read, back to the last decision before the pooling. Before, they never did. Matches already read don't count a second time. The ids are kept in `anticheat_events`, in the same kind of line the crowd's look writes. No new table or column. If this deploy is undone, the older code counts already read pool matches again for players released in between (from reading the code, not run).
- **1 v 1's "back to none" line is no evidence.** It kept a room-only watch from being one for up to 30 days longer, so that watch could hold a prize.
- **The pool's look** no longer works out the room record it never used (100 to 260 ms a player, by the review's measure).

**The full file (logged only)**
- **Three checks on trial**, stored and shown nowhere: a player's hard moves against their own play on the rest, every move of their games together, and the quick moves. The first two read the newest 25 games from move 15 on. They were fitted on 236 honest public players (Lichess open database, CC0): `fitted-readers.ts`, `FAIRPLAY.file.fits`.
- **The 1 v 1 checks start at each game's 5th judged move** (`skipMoves`), since people play prepared moves before it. A cleared game gives no reading any more, and the page says how many were left out.
- **Readings of the same games average how much likelier each says**, not the logs, so a weak one no longer halves a strong one.
- The page says short crowd matches are left out "of the match scores", since the room record reads them. `reading.ts` holds what the Readers share, moved as it was.

**What a player sees:** nothing.

**Measured** (the fitted two, 30 honest public players the fit never saw, 25 games each): none reads 20 to 1. With 8 moves a game known past theory, 8 and 9 of 30 do. That's why they're on trial.

**Changed checks (old → new)**, in `full-file.test.ts` and `fairplay-duel-detection.test.ts`:
- The reading's name: "1 v 1, every move" → "1 v 1, against their level".
- A cleared game: read from what was kept → left out, and said so.
- The sum's average: of the evidence → of how much likelier (30 to 1 and 2 to 1 make 16 to 1).
- Games left out: "no counted move" → "no counted move past the first 4"; crowd matches "left out" → "left out of the match scores".

New: `fitted-readers.test.ts`; four crowd matches around a 1 v 1 release: unread from the pool, unread from before it, unread from before a person's last decision, already read (`fairplay-duel-detection.test.ts`); "back to none" (`room-watch.test.ts`). None guards a rule in `docs/rules/eric.md`.

**Tests:** every unit test of `packages/server` (4,254) and `packages/anticheat` (193) and both their typechecks pass on tree 762ce691a. `packages/app` (5,704, 4 skipped), `packages/core` and `packages/sim` passed just before its last commit, which changes one server line. Each new check of the live rules fails without its fix. `packages/chess`'s own tests and the e2e suite haven't run on it: the PR runs both.

**Lane:** full (`full-e2e`): fair play, live rules. Independent review: ship, nothing to fix first (`reports/review-full-file-follow-up.md` on `review/anticheat-join`). Docs: `docs/areas/fairplay.md`, `docs/decisions/2027-01-01-full-file.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs3axvKCT5PbJUkcMH
