# A job short of judges takes back the devices that dropped it (Dec 18, 2026)

Lane: fairplay. The delta review of #1508's round 2 (S-a, N-1, N-3, N-4, N-5).

**What changed** (`packages/server/src/lobby.ts`):
- `settleTask` tops a job short of judges up from the devices back that dropped it (`topUp`, from `mayReturn`, connected) before it
  decides anything. Before, one back while the job was full stayed idle once the job was short but not empty, so its partner's answer was
  used alone, and during the engine server's rest that failed the job closed for every device given it, the honest one back included.
- It runs only where a drop draws nobody: `replaceJudge` has been tried first, or isn't by design (someone has answered). So it never
  draws a new device, and round 2's S1 cycle can't come back.
- The hand-out takes the latest window's end first, up to `want` (N-4, N-1).
- `mayReturn` and a late answer (`judged`'s `back`) leave out a device benched or at its `uncheckedJobs` limit (`mayJudge`, the rule
  `judgeDevices` draws by), so neither is ever put back on a job (N-3). The job doesn't wait for one either. Accepted (the top-up's
  review, n1): refusing one can settle a job as nobody could, marking its board's people unaudited, where a lone check of its answer
  might have scored it. It takes a device benched or at its limit in the middle of a round, which is rare.
- **B1** (the top-up's review): `mayReturn` also decides what a waiting job is timed by (`armJudgeTimer`). When a device turned
  ineligible inside one `judgeTick` (another job settled as nobody could, an audit's timeout owed, a failed lone check), a job waiting only
  on it got no time, and `alarm()` had already cleared the lobby's timer, so a Classic public match stayed in scoring for good. Now
  `armJudgeTimer` gives an open job with nothing left to wait for the time now, and `judgeTick` settles it at once, as "the job doesn't wait
  for one" says. Chosen over a second `settleTask` pass in `judgeTick` (the reviewer's (b)): it is two lines, it covers every path that
  arms the timer, and a second pass could itself leave an earlier job untimed. A path that turns a device ineligible outside `judgeTick`
  and ends in `afterJudging` (an invalid report, a leave, an async `serverScored`) re-arms the timer with the job at now, so it is
  settled at once; one that doesn't (a spot check's or a late answer's strike, the strike after `refereeAnswer`, `owedScored`) leaves
  the earlier timer standing, no later than any window it was computed from, so the job is settled when it fires.
- The `unscored` line's wording in the decision note and engine.md: it shows only when a job or round nobody scored was the match's first
  unvouch reason (N-5).

Tests: `judges-audit.test.ts`, three new ones (S-a, N-1/N-4, N-3), each failing on e5051c05, and B1's on Classic's 8 jobs (failing on
dd7e577: the timer gone and the job still open at the 15 s tick).
