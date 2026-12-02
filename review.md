# Delta review: #1139, HunChess AntiCheat, the review's fixes (`ae8f0694..0e6cf834`)

Read-only, full lane. **Verdict: fix D1 to D3 before merging (each is small); D4 to D6 can follow. #1143 needs one change (below).**
M1, M2, M3 and m1 were revert-probed: each probe made its new test fail (M1's two halves, M2 in both suites, M3's setting and its draw,
m1 with the old read-then-write `closePool`: 6 `undone` rows for 3 games). `check`, unit and all 15 e2e shards are green on 0e6cf834.

## Findings

**D1 (major): the release reads only the last 30 days, so a pooled player who plays less than about one ranked game a day never gets
out.** `poolAct` reads `duelInputs` (`fairplay-duel.ts:1070`, `ended_at > now − windowDays`, 30) and `poolRead`'s clean read keeps
`windowDays` too (`decide.ts:90`). At 68% short sides, 10 solid games take about 31 pool games (85% short below 1200: about 67), so they
must fit in 30 days. Probe on the PR's fixture: 10 clean 60-ply pool games 2 days apart release; 4 days apart, still pooled on day 40. The
sim runs 21 days, so it can't see this, and nothing tells a person: the pool tab's "Release?" reads crowd matches only. Fix: the release
reads every pool game since `since` (no 30-day cut in `poolAct`'s read, `windowDays: Infinity` in the clean read); the lock keeps 30 days.

**D2 (major): the crowd's automatic release looks after every match for as long as they're pooled; the sim looked once.**
`crowdPoolAct` (`fairplay.ts:866`) runs `looksHuman` after each recorded match and deep re-check, each a new window of the newest 10. The
"0 of every engine kind" in `reports/fairplay-release.md` is one look at match 20 (`fairplay-sim.ts`, `if (looksHuman(ms, 1))`). Pooled
engine users who don't re-reach the ban level (so aren't locked) get unlimited looks: within 5 matches, 59% of "hard positions only", 94% of
"mistake only", 97% of "blended". So "can't free an engine user the sim says it shouldn't" isn't shown. Fix: rerun `FAIRPLAY_RELEASE` on
Actions with the server's rule (a look after each match from the 10th to about the 60th, the lock as `crowdPoolAct` has it, first release
counted). If any engine kind gets out, look once per pooling, as measured. Also stale: "nothing releases anyone by itself"
(`anticheat/src/fairplay.ts:480`).

**D3 (M3 isn't closed): 2 to 8 s is still slower than anyone's wait.** Ranked's measured median wait is 0 s at every queue size
(`reports/ranked-1v1.md`), and residents are let in so one is usually waiting (`resident.ts`). A pooled search never pairs under 2 s
(median 5 s): "it's never instant any more". The draw is also a public hash of the ticket id (`queue.ts:77`; the repo is public), so a
player can compute their own floor and see every pairing wait for it. Fix (settings): no wait (a resident in range takes a pooled ticket
as it would anyone's; pooled players still meet when both are in line), or a random draw kept on the ticket, never the id's hash.

**D4 (minor): two locked players' devices are answered `settled: true` at their first post.** `judgeAsks` settles a game between two
unchecked players at once (`:265`) and `acceptJudging` answers from `fair_at` before its locked check (`:364`). A normal game's first post
never is, and the app stops after one chunk. Network only (probe). Fix: the locked check first.

**D5 (minor): the crowd's pooling of a case in review (no mode, a person's) has no test.** Forcing "crowd" in `actOn` or in
`poolNewAccount` fails nothing (52 and 48 tests pass). One check in `engine-pool.test.ts`.

**D6 (minor): the pool tab and its JSON don't show the row's mode** (`admin.ts:209` doesn't read `ap.mode`), so a person can't tell which
pooled players wait for them. One column.

## Rank Protection (#1143)

It never read `confirmed` or `lifted`: `listOwed` runs in a person's ban's own batch from the games themselves (the pool row still there),
and lifting uses `forgetOwed`. So their removal costs nothing. **1 v 1:** a banned pooled player's normal-game victims are listed; their
pool-game victims are pooled players (left out while pooled, made whole by their own release, then kept out by its `undone` event) or
banned. Correct. **50 v 50: not paid.** A pool match's victim pooled at the ban and released later (now automatic, D2) is never paid. No
release puts crowd rank points back (`closePool` restores 1 v 1 only; a pooled player's crowd results aren't held, so their points move),
and the crowd listing leaves out anyone pooled then (`NOT pooledThen(…)`, `rank-protection.ts:87`), re-listed for 24 h only.
**#1143 must:** (1) drop `pooledThen` from `listOwed`'s crowd statement (keep it for 1 v 1) and say "a release puts their whole rank back"
of 1 v 1 only; (2) merge: conflicts in `fairplay.ts`, `fairplay-pool.ts`, `fairplay-schema.ts` (the same `anticheat_events_user` index
twice: keep one), two tests and two area pages. Take #1139's `closePool` whole (it already reads the snap inside the batch: #1143's
review, 9) and keep `listOwed` in `setCase`'s update batch. Optional: residents are paid too (`honest()` doesn't leave them out), more
often once pooled players meet them sooner.

## Checked and fine

The `mode` column: the table is new on main (no migration); the player's download leaves the pool out; deleting keeps or drops the row
with the case; a guest's sign-in carries it; adopted rows get none (a person's, with the tab's "Release?" as before) and `undone` only
after `snap_at`. The crowd lock reads pool matches only; `crowdPoolAct` feeds `looksHuman` what the pool tab does; a crowd release can't
re-pool by the new-account rule (it reads after `decided_at`). A review stays a review in 1 v 1. A locked player's job is sent and its
answer dropped; a give-up clears `deepWait`. m3 documented, m5, m6, n1 and n2 done with tests. The pool numbers follow from the code:
the rerun checked out 6188c980 (60 games kept) and only comments changed since; 115,673 and 30.9 games match the formula at q = 0.676.
