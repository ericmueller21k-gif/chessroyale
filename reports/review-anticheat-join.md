# Review: the four anti-cheat pieces, joined (claude/anticheat-full-file at add33f1e)

**Verdict: SHIP.** The join loses nothing and adds no fault that I found. Three findings below are older than the join; F1 is the one worth
fixing soon. Only the joining was reviewed. No browser tests were run.

Probes: `packages/server/test/anticheat-join.probe.test.ts` (five tests; F1 and F2 fail on purpose, three pass).

## Findings (none made by the join)

### F1. 1 v 1's way out of the pool throws away crowd matches the deep check hasn't read yet. Medium
- **Where:** `packages/server/src/fairplay-duel.ts`, `poolAct`, the release; read by `weighed` and `levelInputs` in `fairplay.ts`.
- **Steps:** 1 v 1 pools a player. In the pool they play a crowd match at the one-match ban bar, and it waits for the deep check (off-peak for
  the pool). They play clean 1 v 1 games and are released. Then the deep check reads the match.
- **What happens:** the match counts for nothing (level none), because the release is dated after it. Read before the release, the same match
  keeps them in the pool.
- **Older than the join:** main at 636c8a001 does the same, after 10 games in this probe. With the new way out it took 5, so it gets likelier.
- **Smallest fix:** before the release, write the `look` event that `crowdPoolAct` writes, with `last` at the pooling (`pool.since`). Pool
  matches then count once they're read. Pool matches already read would count again too, so a player at the crowd's review level would go to
  review: the director's call.

### F2. 1 v 1's "back to none" note counts as evidence against a room-only watch. Low
- **Where:** `fairplay.ts`, `ROOM_ONLY`; the note is written in `fairplay-duel.ts`, `duelRelevel`.
- **Steps:** 1 v 1 opens a watch. On day 25 its level goes back to none and the note is logged. The room record keeps the case open.
- **What happens:** the watch isn't room-only until 30 days after the note (day 55), though 1 v 1's own watch would have closed on day 30.
  Until then it can hold a prize and asks for deep checks.
- **Older than the join:** the same on the crowd piece alone (abaa8a831).
- **Smallest fix:** leave that note out in `ROOM_ONLY`, as a place's line is.

### F3. The crowd's one look works out the room record 20 times and uses none of them. Low
- **Where:** `fairplay.ts`, `crowdPoolAct`: `playerLevel` for each of the first 20 pool matches, where only the ban level is read.
- **What happens:** for a crowd-pooled player whose first 20 pool matches are all read and who wasn't released, each new level takes about 100 ms
  at 12 picks a match and 260 ms at 48, against 1 ms without the room's numbers. It repeats at each match's end and after each deep read, and
  pooled players meet each other, so several can come at once. The decision note says 5 to 18 ms a player.
- **Older than the join:** the same on the crowd piece alone (96 ms).
- **Smallest fix:** drop `room` from the inputs in `crowdPoolAct`.

## What was checked

1. **The places in JOIN.md.** All three hand changes are right. I took each one out by itself and J1's new test failed each time. I compared every line each
   piece added with the joined files: each missing line was replaced by later work on main, in the full file or in another piece. `raiseWaits` is called in
   three places (`setCase`, `raiseCase`, `duelRelevel`) and all three keep the room record's rule. I found no other silent meeting.
2. **The states.** One account went through a room watch, 1 v 1's pool, a room line in the pool, the way out, and the room record again: one
   pooling, one release, no second hold, and the closer watch stayed on. The lock, a second pooling and a person's review are held by the
   existing tests, which pass.
3. **Stored data.** The only schema change is the new table `fairplay_files`; the rest is inside JSON already stored. On a filled
   database: main to join changed no other row but the schema's version, a second run changed nothing, and main's code then the join's again
   worked. Deletion removes the file. The download names none of the new data. One gap: an account in review deleted while the deploy is undone leaves its
   file row for as long as its case is open. That is rare enough to leave.
4. **Cost of one finished match** (local D1, main against the join):

   | | Main | Join |
   |---|---|---|
   | 1 v 1, second device's numbers: calls / rows read | 45 / 174 | 45 / 174 |
   | 1 v 1, prices posted | 24 / 72 | 24 / 72 |
   | Crowd match, clean player with 35 before | 10 / 83 | 10 / 93 |
   | Crowd match, one over the room's bar | 7 / 37 | 14 / 110 |
   | Full files, each 15 minutes, nothing due | none | 5 / 18 |

   Neither side queued a deep search for these matches. The join adds Maia's second question on quick moves (up to 26 a side here, where every move was quick).
5. **Tests.** Typecheck passes. `packages/anticheat` and the eight touched server files pass (387 tests). Every test name missing against a
   parent was removed by main or by the 1 v 1 piece's new release rule, none by the join.

## Left open
- `duelQuick` isn't in `READERS`, so the quick moves are stored and nothing reads them yet. The notes plan to add it once it's in main.
- The case page's "left out" sentence for short crowd matches, as JOIN.md says.
- By reading only: a room watch on a reported player keeps that report from counting as clean (`CLEAN`), so it slightly loosens a reporter's limits.
