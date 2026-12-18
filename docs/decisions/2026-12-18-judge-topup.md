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
  `judgeDevices` draws by), so neither becomes a job's only judge (N-3). The job doesn't wait for one either.
- The `unscored` line's wording in the decision note and engine.md: it shows only when a job or round nobody scored was the match's first
  unvouch reason (N-5).

Tests: `judges-audit.test.ts`, three new ones (S-a, N-1/N-4, N-3), each failing on e5051c05.
