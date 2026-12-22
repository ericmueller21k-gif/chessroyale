# Brief: the residents' lists (Dec 22, from the improvement hunt, notes/hunt/anticheat.md findings 1 and 2, checked again)

One PR, two small fixes, both in what the residents' host asks for. Lane: full (fair play). Read docs/areas/fairplay.md first.

**1. The ranked 1 v 1 table is read whole on idle polls.** packages/server/src/fairplay-duel.ts:442 and the first query of `residentsDeepList` (about :944).
The checker's count on a local D1: 50,001 rows read for each at 50,000 games with nothing waiting; 3 with `INDEXED BY ranked_1v1_games_wait` in both. The
query errors if that index is missing: ranked-schema.ts:114 makes it with the column, so prove it can't be missing (an old database, a fresh one, a half-made schema).

**2. An honest player in the pool can wait forever for the look that frees them.** packages/server/src/fairplay-deep.ts:128 takes the newest first, so with others
in the pool or at watch the player's first 20 matches are never all read. The checker ran the real `deepCheckRun` with its budget and schedule: with 2 others pooled, never (60 days).
**Not plain oldest-first**, the finder's idea: a pooled player whose look is done keeps queueing matches that then go ahead of the newcomer's, and 4 such players still mean never.
**What worked:** only the matches the one look reads (each crowd-pooled, unlocked, not pooled-again player's first `release.lookAt` since `anticheat_pool.since`) go in their own place right
after review/released, oldest first; everything else keeps today's order. A LEFT JOIN on ROW_NUMBER() over those players' pool matches (admin.ts's `looks` query counts the same way), about 6 lines, no extra
searches. Then the look comes on day 6 in every case but many poolings on one day.
- No test guards this today: the fix needs one with a backlog of others already looked at, and one with watched players in front.
- Measure what the join itself reads (rows, on 50,000 matches), and give it an index only if it needs one.
- Accepted on purpose: watched players' matches wait while a look is pending. The budget (`deep.dailySearches`) is Eric's: don't raise it.

The repo is public: write what was slow or stuck and how it's fixed, never how someone could use it.
