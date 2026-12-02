# Delta 2 review: #1139, HunChess AntiCheat, the delta review's D1 to D6 (`0e6cf834..f33bb5d5`)

Read-only, full lane. **Verdict: D1 to D6 hold. Before merging, fix m1 (small) and decide P1 (one line, from before this round), and wait
for a green e2e run. #1143 must change how a pooled new account is paired (below).** Each of D1 to D4 was revert-probed and its new test
failed (D1's two halves apart; D5's two callers apart too). The touched suites (`decide`, the silent pool, bosses, engine pool, queue: 120
tests) pass at 8d123d9e; f33bb5d5 adds only a settings comment from main. `check` is green, but every e2e run this round was cancelled by
the next push, and f33bb5d5's is still running.

## The fixes

- **D1 holds.** Only `poolAct` passes `Infinity` (`duelVerdict` keeps 30 days), the clean read drops the cut, and the lock keeps
  `windowDays` through `duelLockSettings`. With the server read capped the server test fails, with the clean read capped `decide`'s fails,
  and with no cut on the lock two `decide` tests fail.
- **D2 holds as a fixed set.** `since` is set once per pooling (`openPool` runs on entry only), a pooled player's rows are never deleted,
  and `played_at` and `counted` never change, so the same ten are read every time. The newest window put back, or the newest twenty, fails
  the new test. The report's 23 rows equal batch run 46866553672's artifact row for row, and nothing the sim reads changed after d47162e1.
- **D3 holds.** No per-ticket wait or draw is left, and the queue's answers carry nothing about the pool. A wait still comes from who is in
  line: residents sit at 600 to 2,200 (mean 1,150), so a pooled player well above that waits for the range to widen by 10 points a second,
  while at launch an honest one meets people. That's built into any pool; give residents a spread that reaches pooled ratings before launch.
- **D4, D5 and D6 hold.** D5 as built (M1's call) means the crowd's usual way in pools with no mode: one match past the review bar opens a
  review when it's recorded, and the second makes the ban level (probe: a new account's two engine matches go review, then pool with no
  mode). So the one look applies only to crowd poolings that skip a review, such as a deep read that lifts a watch to the ban level.

## Findings

**m1 (minor, this round): the one look waits only for the ten it reads, and by then the lock no longer covers the twenty.**
`looksHuman` needs its newest ten solid matches deep-checked, and pooled players' matches are deep-checked off-peak only (03 to 10 UTC),
newest first. Probe: with matches 11 to 20 deep-checked and 1 to 10 still waiting, `relevel` releases. A ban-bar match among 1 to 10 found
later never counts, because `levelInputs` reads after the release's `decided_at`, and the lock reads the newest twenty by then. The sim
read all twenty deep-checked with the lock over them. Fix in `crowdPoolAct`: wait until every row of `first` is deep-checked, run the lock
over them as the sim did (`playerLevel` over the first m of them, for each m), then `looksHuman`. The comments, the area page and the
report already say "when all are deep-checked".

**P1 (major, from before this round, but it decides whether D2's honest numbers hold): a pooled player's quiet crowd matches are never
queued for the deep check.** `recordFairPlay` queues on a score of `deep.queueScore` (2) or more, or a level, and the pooling's matches
leave `playerLevel`'s 10-match window by the tenth pool match. Probe (pooled by two engine matches, then 20 quiet ones): the level reads
ban through match 8 and none from match 10, and matches 10 to 20 are never queued, so the look's ten are never all read and nobody is
released until a later match scores 2 or more. The sim deep-checks every pool match, so its 330 to 886 honest players out per 1,000 won't
happen on the server. Engine users' matches score high and are queued, so the lock still works. Fix: queue every match of a pooled player
(`|| c?.status === "pool"` in that condition), as the sim and the deep check's comment assume.

**n1:** the pool tab's "Pooled by" says "The crowd (released on its own)" for a crowd row past its one look or pooled again, which is a
person's to release by then.

## Rank Protection (#1143)

The earlier list is done: #1143 already carries #1139's head (f33bb5d5), its crowd listing pays pooled players, its `closePool` is #1139's
and the index is there once. Merge #1139 first, and merge it into #1143 again after m1 or P1.

**#1143 must fix one new tell, from its new-account pairing meeting D3.** A pooled ticket counts no games (`queue.ts`, its review's 4), so
a pooled account with fewer than 10 rated games meets a resident at once, while an honest new account alone with a resident waits
`crossAfterMs` (20 s). Probe on 97b7136c: the honest one pairs at 20,000 ms and the pooled one at 0, so a cheater pooled within their
first ten games sees their search go from 20 s to instant. Keep the pooled ticket's games, and let a pooled new account meet a resident
after `crossAfterMs` whatever else the resident could do (the `lonely` test is what stranded them). Test: an honest and a pooled new
account, each alone with a resident, pair at 20 s and not before.

**Does the one look change who gets paid back?** No. 50 v 50 pays a pool match's victims whether or not they're ever released, and 1 v 1
leaves out a victim pooled at the time, whom any way out but a ban makes whole (`closePool`'s record and its `undone` events) whenever it
comes. It changes who is in pool matches: one look frees 87 and 91 per 1,000 part-time engine users (looking after every match freed 465
and 554), so most stay pooled without a ban, and `honest()` pays them as a banned player's pool-match victims. That's harmless while
pooled players stay off the leaderboards and a later ban holds their results, but `rank-protection.ts` should say so in place of "often
an honest player released later": with one look, D5's poolings from a review and P1, most pool-match victims wait for a person.
