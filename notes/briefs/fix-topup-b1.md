# Fix round: the judge top-up's blocker B1 (branch claude/fairplay-judge-topup, head dd7e577)

You are a fresh helper for HunChess (repo ericmueller21k-gif/chessroyale). Full lane, Opus, xhigh. Read CLAUDE.md, docs/areas/fairplay.md
and docs/decisions/ for the top-up (git log on the branch names the file). Branch `claude/fairplay-judge-topup` is stacked on #1508
(`claude/fairplay-flat-unvouch`, e5051c05). Work on that branch, push there; don't open a PR, don't touch other branches.

## B1 (blocker): a Classic public match can freeze in scoring for good
`mayJudge` inside `mayReturn` (packages/server/src/lobby.ts ~4536) is also what `armJudgeTimer` (~5376) uses to time a waiting job.
When a device turns ineligible inside one `judgeTick` (~5340), a job waiting only on it gets no timer; `alarm()` already set
`r.timer = null` (~2380), so nothing settles it again (`resendJudgeWork` skips it via `mayReturn`; a late answer is refused by
`judged`'s `back` check (~4582) before `settleTask`).

Reproduction (the reviewer's probe): a `LobbyCore` on DEFAULT_SETTINGS (Classic, 8 jobs), 3 judging devices + 1 bystander, `auto`,
`auditShare` 0, engine server set up (`auditsDue`), the other 6 jobs answered. A's account already has 1 unchecked job (limit 2).
Job J = [Y, Z] before J1 = [A, Z] in `Object.values(tasks)`. Y drops at +1 s, so A is drawn onto J (A's window on J ends 1 s after its
window on J1). At +2 s A and Z drop. At +15 s one `judgeTick`: J waits on A (window open); J1 settles as nobody could; `unaudit([A, Z])`
takes A to 2, so `mayJudge(A)` is false; `armJudgeTimer` finds nothing to time for J. At head: `r.timer` null, phase stays `scoring`
2 minutes later. On e5051c05 the same script reaches `reveal`. Other triggers in the same tick: J1's verdict/referee timeout
(`fallback` → `unaudit`), an audit timeout (`audited` → `owe` → `uncheck`), a failed lone check (`loneScored(null)` → `useAlone`).

Fix, the reviewer's options (smallest first): (a) `armJudgeTimer` times tried devices' windows with a time-only filter (not
`mayJudge`); (b) `judgeTick` runs a second `settleTask` pass over open jobs after its loop; (c) `armJudgeTimer` pushes `now` for an open
job with nothing to time. The decision note says "the job doesn't wait for one", which (b) or (c) match: pick one of those (your call,
the one with the least code and the fewest ways to break), and make sure no other path can leave an open job untimed.
Test: a unit test on DEFAULT_SETTINGS reproducing the scenario above (fails at dd7e577, passes after). The Crowd ring harness can't
reach it (one job per round).

## Nits to fold in (no separate review)
- n1: refusing a benched/at-limit device can settle a job as "nobody could" and mark the board's pickers unaudited, where before a lone
  check might have scored it. Accept it; say so in the decision note (rare: benched or at limit mid-round).
- n2: the note's "so neither becomes a job's only judge" claims too much: say "is never put back on one".
- n5: rename the S1 (round 2) test: it gets the job as soon as the job is short.
- n6: the PR body (branch `claude/fairplay-judge-topup-stills`, `PR-BODY.md`): drop "only affects jobs whose judges drop and come
  back" (mayReturn also decides what a waiting job is timed by) and the "None … fewer honest players marked" claim (n1). Push the body there.
- n3 (speed samples of a topped-up device include its time away) and n4 (no top-up during a lone check): leave; list them in the PR
  body as known and accepted.

## Budget and rules
- About an hour. Prove it with typecheck, the server unit tests you touch (judges-audit, judges, lobby), and mutation-check your new
  test once by hand (revert the fix, see it fail). No sims, no e2e locally.
- Commit messages end only with: `Claude-Session: https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn`. American English.
- Never print env vars, inspect /proc or auth files, force-push, rebase a pushed branch, or push empty commits.
- Report to the director with send_message (session_id "@parent"): the head sha, which option and why, the test's name, before/after
  results, and anything you left. Then stop.
