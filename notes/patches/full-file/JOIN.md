# The join: where the pieces met, and what was kept

Reviewed at add33f1ee: ship (`reports/review-anticheat-join.md` on `review/anticheat-join`). Its three findings and the sentence below are fixed in the follow-up.

Branch `claude/anticheat-full-file`, one merge commit a piece, in this order:

| Commit | Brings in |
|---|---|
| 87913cec3 | main bf6a4b09f |
| 8653d6252 | quick moves, e4ee58044 |
| f7571d2f8 | 50 v 50's room record, abaa8a831 |
| afe730251 | 1 v 1's guard, lock and way out, e54010041 (not the two unreviewed sim commits after it) |
| add33f1ee | main 636c8a001 (#2008, #2011, #2012), no clash |
| 7d6b959e0 | the room record's note cut to 248 words, docs only (two commits) |
| bca6d583a | main de5ce48e4 (#2000, #2006, #2013); one clash, `UPDATED` in `Legal.tsx`, kept "January 1, 2027". Typecheck and server 4,289, app 5,708 (4 skipped), core and anticheat 918 pass |

To see only what was written by hand in a merge: `git show --remerge-diff <commit>`.

## Read these: two pieces met and the code was changed for it

All three are in f7571d2f8, and one rule is behind them: the room record's watch asks for no deep check in any mode (its own review, finding 2). It was written before main's queue of waiting 1 v 1 games (89f8bf1b6, `fairplay-queue.ts`), where any watch moves a player's waiting games up. Git merged the first and third without a word, and the result would have broken the rule.

1. **`fairplay.ts`, `setCase`.** Main calls `raiseWaits` for every watch. Kept, except for a watch by the room record alone (`free`, the crowd piece's own test just above it).
2. **`fairplay-duel.ts`, `endStaleWaits`** (a marked clash). Kept main's newer form, which moves each side to its tier. The crowd's `NOT ROOM_ONLY` went onto its watch line, so a room-only watch keeps no old game waiting. Main's review and pool line is as it was.
3. **`fairplay.ts`, `raiseCase`.** When something else watches a player whose case the room record opened, the crowd piece queues their crowd matches, "as they would have". Main would also have moved their waiting 1 v 1 games up, so that is done there too (`raiseWaits(userId, 1)`).

One new test holds all three: "a watch by the room record alone moves no waiting game up and keeps none waiting; a watch by anything else on that case does both" (`fairplay-duel-detection.test.ts`). It fails with 1 and 3 taken out.

## Marked clashes where both sides were simply kept

- `fairplay-duel.ts`, `residentsDeepList` (f7571d2f8): main's look through each tier's newest games, with the crowd's `NOT ROOM_ONLY` on its case test.
- `full-file.ts`, `READERS`, and the package's `index.ts` (f7571d2f8): both lines. The rest of `full-file.ts` is the reviewed f181a54d0.
- Import lines in `fairplay-duel.ts` and `fairplay-duel-detection.test.ts` (all merges): every name either side uses.
- `docs/areas/fairplay.md` (afe730251): the room record's test line and the 1 v 1 piece's new `decide.test.ts` line.

## Met without a clash, read, nothing changed

- **`duelRelevel`:** the crowd's line (1 v 1's watch is written on a room-only case) and the 1 v 1 piece's two (no repeated ask after the deep check gave up; read again when a wait ends). The second means `duelRelevel` runs more often; a room-only case still gets one 1 v 1 line, because the case stops being room-only with it.
- **A review the guard turns into a watch** is still a 1 v 1 watch, so the full file is still asked for.
- **A release from the pool** writes a watch by `anticheat` at the decision's own time, so it never counts as room-only.
- **The quick moves' numbers** (`q`) ride along when the deep check rewrites a side, and no level, guard or release reads them.
- **The 1 v 1 piece's change** to the game's code is line for line what it was on its own branch.
- **The full file's sum:** match scores and the room record read the same crowd matches, so `addUp` averages them. The room record is in the sum and on the page, as its review passed it, not on trial.

## Left as it is, for someone to decide

- The case page says crowd matches with fewer than 4 counted moves are "left out". The match scores leave them out, but the room record reads their counted moves. Only the sentence is off.
