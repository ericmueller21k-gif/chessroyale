# A round or job nobody scored unvouches (Dec 18, 2026)

Lane: fairplay. The follow-ups of #1453 (item 2): a lone silent device got every round scored flat and the match still paid as
checked. The review of #1508 tightened judge mode.

**What changed** (`packages/server/src/lobby.ts`):
- `scoreTimeout`: a round nobody scored unvouches the match.
- `settleTask`: a job nobody scored fails closed (`unaudit`) for every device given it and for the board's own people, where audits are
  due; else the match is unvouched. Its board builds no fair-play case.
- The results of an unvouched match say "Some moves in this match couldn't be checked, so it pays as a solo game." (`unscored`) when
  the match was first unvouched for a round nobody scored, or for a job nobody scored in a friends' lobby or one with no engine server
  set up. A match keeps only its first reason (`unvouch`), so one unvouched first for something else (a host's round alone, say) shows the
  usual unvouched line. In a public match a job nobody scored unvouches nothing: the players it marks see the unaudited line instead.
  (Corrected Dec 18 by the follow-up, [2026-12-18-judge-topup.md](2026-12-18-judge-topup.md): it said "for any round nobody scored".)
- A job is settled as nobody could only once no device given it can still answer: one that dropped by disconnecting keeps its window
  (`mayReturn`), and one past its window is heard while the job is open. Either is back on the job only while it's short of judges
  (`resendJudgeWork`, `judged`), or once nobody else is on it (`settleTask`). One whose place a replacement took stays off it, so
  dropping and coming back draws nobody new (round 2 of the review, S1: else a device could cycle until its partner was drawn beside it).
- One of the board's people with no pick in the job is not marked: nothing of theirs was scored (round 2, N2).

**Why the board's people, not the whole match:** it shuts the silent-judges path for a player who never judges and costs only that
board. Unvouching would let two silent accounts cost everyone.

**Why honest players pay nothing new:** a host answering any round unvouches already. A job reaches "nobody" only when every judge
device was tried and none answered in its window, so a blip or a mass close costs nothing. The judge-marks sim (honest, 1 seed): 0
marked at every size.

Tests: `device-trust.test.ts`, `judges-audit.test.ts` (each fails on the old code).
