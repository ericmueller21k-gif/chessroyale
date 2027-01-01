# The judges' checks, second look (claude/anticheat-judges at 8e33f47c5)

Verdict: **NOT YET**. Two small fixes first (A, B), and one decision for the director (C). Probes: `packages/server/test/judges-review-own.test.ts`;
the ones named FINDING fail on 8e33f47c5.

## 1. The earlier findings: fixed, each with a check that fails without its fix
Each fix was taken out alone, in a copy of 8e33f47c5.

| Earlier finding | Without its fix |
|---|---|
| 1. Struck on a 4-point margin when the third device is silent | judges-audit: 1 fails ("small differences all round strike nobody") |
| 2. The added search pushed other lobbies' checks past 12 s | engine-queue: 3 fail (3 x 12 moves, 4 x 8 moves, the order) |
| 4. A job sent again near its window's end marked the device quiet | judges-audit: 1 fails ("a job sent again on coming back") |

3 (a late partner struck too) was kept on purpose; it now waits for our own run like the rest.

## 2. Can an honest device still be struck?
**A. Yes, when two others agree with each other.** `packages/server/src/lobby.ts:6331`. The third device's answer strikes the odd one out at
once, on its account, with no run of ours. Seen with two modified apps making the same change, and with two honest devices on a new build
against an honest one on the old. Older than this branch, but it's the one path by numbers left out of the new rule. Fix: `distant`, as the others do.

**B. Yes, when a deploy changes the devices' build while a check waits** (up to 24 h). `packages/server/src/judge-replays.ts:54` and `:187`. An
`audit`, `lone` or `recheck` row keeps no build; it's stamped with the build of the moment it's turned into `own`, after the deploy. Both honest
devices of a pair get a strike (probed for `audit` and `lone`; `recheck` by reading). A row queued as `own` is stamped as it's queued and is dropped correctly. Fix: keep the build as the row is queued, drop
it if it's another by then.

**C. Yes, when the device's own page is older than the server.** `judge-replays.ts:35`. The build stamped is the Worker's. An open tab keeps its
old files until it loads again, and `judged` names no build, so its honest numbers are compared with a build it never ran. Fix: the device names
its build; another than the server's, or none, is never queued.
The 1 v 1 check met the same question on Dec 1 (S1 in `docs/decisions/2026-12-01-duel-detection-simplify-review.md`) and made a difference
from our program never a watch: an ARM phone (determinism measured on x86 only), a forgotten `DUEL_JUDGE_REV`, a page on an older engine file.

**No strike, checked:** our run late, past its keep, taken and never answered, restarted halfway, answered twice; rows with the column empty.

**The live database.** The column is added with one nullable `ALTER TABLE`; rows stay, and the old Worker's writes still go in while both run. Undone,
the old code drops a waiting `own` row with no strike.

**Cost.** One run took 0.3 to 0.9 s here. Were every one of the estimated 8,800 replays a day to need one, about 2.2 h of one core on top of 7.8 h of
searches. How many honest jobs need one wasn't measured here.

**What waits.** Only other checks. Nit D: `scripts/residents/replay.ts:99` has no time limit on our run, where the engine server's searches give up
after 60 s. One that hangs stops all replays until the host restarts; nobody is struck, and the 12-hour alert tells us.

## 3. Does a player wait on any of it?
No. The queue is written with `waitUntil` (`lobby-do.ts:218`) after the numbers have scored, and the run is on our host. Nothing in scoring reads it.

## The fixes tried together (A and B)
judges-audit 95, device-recheck 20, judge-replays 14 and account-data 14 pass, the server's typecheck too. A's and B's probes pass; C's still fails.

```diff
--- lobby.ts, refereeAnswer
-if (j !== matches[0]) this.strike(j, why);
+if (j !== matches[0]) this.distant([j], why, quickPart(ref.job), ref.boards[j]!);
--- judge-replays.ts, queueReplay
-r.sent ? JSON.stringify({ sent: r.sent }) : null
+JSON.stringify({ sent: r.kind === "recheck" ? r.board : r.sent, build: duelJudgeVersion() })
--- judge-replays.ts, replayVerdict
-const sent = row.kind === "recheck" ? board : JSON.parse(row.own ?? "{}").sent;
-if (!sent) {
+const { sent, build } = JSON.parse(row.own ?? "{}");
+if (!sent || build !== duelJudgeVersion()) {
```

# The fixes, checked (2b5688717)

Verdict: **SHIP** while the game is before launch. One thing to settle before launch: F.

A, B, C and D are fixed. Each was taken out alone in a copy, and its check failed (judges-audit 2, judge-replays 1, judges-audit 3, judge-replays 1).

**F. New in this commit: on a day whose checks are spent, honest players on a page from before a deploy of another build lose their match pay.**
`packages/server/src/lobby.ts:5649` (`verifyAfter` returns false when no judge of the job is on our build), so the job fails closed (`unaudit`). After
`uncheckedJobs` (2) such jobs a device judges no more, and once none is left the whole match is unvouched: everyone in it pays as a solo game, unranked.
Whole honest matches, three seeds each, the engine server refusing every check (`packages/server/test/judges-review-oldpage.test.ts`):

| Devices | Pages | 8e33f47c5 | 2b5688717 |
|---|---|---|---|
| 2 or 6 | all older | 120 jobs, nobody marked | 3 to 12 jobs, every judge marked, the match unvouched |
| 6 | half older | not run | 120 jobs, 2 marked, the match vouched |
| 2 | half older | not run | 120 jobs, nobody marked |

It needs both at once: a build change (or this first rollout, as today's pages name none) and the day's checks spent. It lasts until those tabs load
again. It goes against the Dec 4 rule that a spent day never costs honest players their pay. Letting such jobs pass unmarked would fix that, but a
modified app could then name no build and go unchecked on a spent day. No code is needed if a build change is deployed just after the day's checks
reset (UTC midnight) and the old tabs load again before they run out.

**The author's other two questions.** The rule for a second build is right, and so is a match already running at the deploy (nobody queued). In a pair
with one device on our build, comparing the first judge's board is safe: `boardsAgree` needs the same moves and the same numbers on both.
