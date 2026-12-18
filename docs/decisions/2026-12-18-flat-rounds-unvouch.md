# A round or job nobody scored unvouches (Dec 18, 2026)

Lane: fairplay. The follow-ups of #1453 (item 2): a lone silent device got every round scored flat and the match still paid as
checked. The review of #1508 tightened judge mode.

**What changed** (`packages/server/src/lobby.ts`):
- `scoreTimeout`: a round nobody scored unvouches the match.
- `settleTask`: a job nobody scored fails closed (`unaudit`) for every device given it and for the board's own people, where audits are
  due; else the match is unvouched. Its board builds no fair-play case. The results say "Some moves in this match couldn't be checked,
  so it pays as a solo game." (`unscored`).
- A job is settled as nobody could only once no device given it can still answer: one that dropped by disconnecting keeps its window
  and gets the job again when back (`mayReturn`, `resendJudgeWork`), and one past its window is heard while the job is open.

**Why the board's people, not the whole match:** it shuts the silent-judges path for a player who never judges and costs only that
board. Unvouching would let two silent accounts cost everyone.

**Why honest players pay nothing new:** a host answering any round unvouches already. A job reaches "nobody" only when every judge
device was tried and none answered in its window, so a blip or a mass close costs nothing. The judge-marks sim (honest, 1 seed): 0
marked at every size.

Tests: `device-trust.test.ts`, `judges-audit.test.ts` (each fails on the old code).
