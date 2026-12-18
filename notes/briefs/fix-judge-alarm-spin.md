# Fix: the judging timer spins when a lone answer's judge is struck during its grace (pre-existing on main)

You are a fresh helper for HunChess (repo ericmueller21k-gif/chessroyale). Fair play / server judging: full lane, Opus, xhigh. Read
CLAUDE.md, docs/areas/fairplay.md. Work on a NEW branch `claude/fairplay-judge-spin` from origin/main; push there; don't open a PR.

## The bug (found by two reviewers on Dec 18, measured, not fixed)
A job answered by one judge alone gets a grace (`t.waitUntil`) for its partner. If that judge gets a strike before the grace ends
(an invalid report on another job, a spot check, …), then at `waitUntil` `settleTask` (packages/server/src/lobby.ts) sees
`trusted === false`: it neither asks for the lone check nor clears `waitUntil`. `armJudgeTimer` then re-arms the lobby's timer at that
past `waitUntil`, and the Durable Object's alarm fires again at once, over and over, until the partner's own window ends (up to about
15 s of a hot loop). A probe ran 500 to 1000 alarms at one instant. It's the same on main and on the judge top-up branches.

Proposed fix (the finder's): in `settleTask`, `if (!lone || !trusted) t.waitUntil = undefined;` (now `if (!lone)`). Check it's right:
after the grace with an untrusted lone judge, what should the job do (wait for the partner's window, a replacement judge, the lone
check, useAlone)? Make sure the job is still timed by something real after the clear (the partner's window, mayReturn), and that no other
path can re-arm the timer at a time already past while scoring. If the one-liner isn't the right cause fix, make the smallest one that is.

## Test
A unit test (the ring harness is fine; Crowd, k=3): p answers a job alone and gets its grace; p is struck (e.g. an invalid report on
another job) before the grace ends; advance past the grace. Assert the number of alarms stays small (no repeated alarms at one instant)
and the job and match settle as they should. It must fail on origin/main and pass after; revert the fix by hand once to see it fail.

## Budget and rules
- About an hour. Typecheck; the server tests you touch (judges-audit, judges, lobby, lobby-do-judges). No sims, no e2e locally.
- A decision note `docs/decisions/2026-12-18-judge-timer-spin.md` (about 5 lines) and a line in `docs/areas/fairplay.md` if it describes
  the grace. A PR body at `PR-BODY.md` on a separate branch `claude/fairplay-judge-spin-stills` (what changed, why, the test, changed
  checks: none expected), never on the work branch.
- Commit messages end only with: `Claude-Session: https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn`. American English.
- Never print env vars, inspect /proc or auth files, force-push, rebase a pushed branch, or push empty commits.
- Report to the director with send_message (session_id "@parent"): the head sha, the fix and why, the test's name, before/after. Stop.
