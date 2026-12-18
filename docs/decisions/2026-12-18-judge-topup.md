# A job short of judges takes back the devices that dropped it (Dec 18, 2026)

Lane: fairplay. The delta review of #1508's round 2 (S-a, N-1, N-3, N-4, N-5), then the top-up's own review (B1). How it works now:
`docs/areas/engine.md`, "the judge".

- `settleTask` tops a job short of judges up from the devices back that dropped it, before it decides anything. Before, one back while the
  job was full stayed idle, so its partner's answer was used alone, and during the engine server's rest the job failed closed for every
  device, the honest one included. It runs only where a drop draws nobody, so it never draws a new device and round 2's S1 cycle can't come back.
- A device benched or at its `uncheckedJobs` limit is never put back on a job (N-3), and the job doesn't wait for one. Accepted (n1): this
  can settle a job as nobody could where a lone check might have scored it; it is rare, mid-round only.
- **B1:** `armJudgeTimer` gives an open job with nothing left to wait for the time now, so `judgeTick` settles it at once (before, a Classic
  match could stay in scoring for good). Chosen over a second `settleTask` pass: two lines, every path that arms the timer, and no new
  untimed job. Paths outside the tick either re-arm through `afterJudging` or leave an earlier timer that still fires.

Tests: `judges-audit.test.ts`, four new (S-a, N-1/N-4, N-3, B1), each failing before its fix.
