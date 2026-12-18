Fixes the judging timer spinning when a lone answer's judge is struck during its grace. Two reviewers found it on Dec 18, on `main` and on the judge top-up branches. Branched from `main` at f95738c6. It merges cleanly with `claude/fairplay-judge-topup` and `claude/fairplay-flat-unvouch`, and `judges-audit.test.ts` passes on a merge with the top-up (59 tests).

## What changed

`packages/server/src/lobby.ts`, `settleTask`:
- A judge that answers a job alone gets a grace for its partner (`waitUntil`, `graceMs` 1 s or `graceFactor` 2 times its own time), and the engine server then checks its answer alone. If the judge was struck before the grace ended (for example, its late answer to another job didn't hold together), the job did nothing at the grace's end. A struck judge isn't trusted alone, so no lone check was asked, and the grace wasn't cleared either. `armJudgeTimer` then set the lobby's timer at that past time, and the Durable Object's alarm fired again at once, over and over, until the partner's window ended. That is up to about 15 s of a hot loop; the reviewers' probe counted 500 to 1000 alarms at one instant.
- Now a struck judge gets no grace (`if (!lone || !trusted) t.waitUntil = undefined`). This is what already happened when a judge was struck before answering, and what the code's own comment says: a struck device is never trusted alone while its partner is still searching. The job waits for the partner's whole window (`SCORE_TIMEOUT_MS`, 15 s). If the partner answers in time, the two answers settle the job as usual. If not, the partner is dropped and the struck judge's answer goes to the engine server alone (`lone:`), which scores the job.
- I checked the lobby's other judging times for the same kind of spin. A pending judge's window, an engine server request and a deep re-check are each settled or cleared by `judgeTick` when they come. A grace is only ever set while exactly one valid answer is in, and that answer never leaves the job. So with this change, no judging time can stay in the past after a tick. The redundant `&& trusted` in the branch that sets the grace was removed.

Tests:
- `packages/server/test/judges-ring.ts`: `advance` now throws when the lobby's timer fires 100 times at one instant, and it records when each alarm fired (`alarms`). Before, a spin hung the test worker in a synchronous loop, so the bug could only show as a timeout.

Docs:
- `docs/areas/engine.md`, the judging paragraph: a judge with a strike, from before or during its grace, gets no grace. (The grace is described there, not on `fairplay.md`.)
- New decision note: `docs/decisions/2026-12-18-judge-timer-spin.md`.

## Player-visible changes

None. This is server judging only.

## The test

`judges-audit.test.ts`, "the judging timer (Dec 18)": a Crowd match with three devices (the ring harness, k=3, no audits drawn).
1. In round 1, one judge sits out. Its partner's answer goes to the engine server alone, and the one that sat out owes a late answer.
2. In round 2 that device judges again and answers alone while its partner sits out, so it gets its grace. (The test tries judge seeds until round 2's draw gives it the job.)
3. Before the grace ends, it sends a late answer to round 1's job that doesn't hold together, which is a strike.
4. Past the grace, the job is still open, its grace is cleared, and no lone check has been asked.
5. At the partner's window, the answer goes to the engine server alone. From the strike to here the lobby's timer fired at most 3 times, never twice at one instant.
6. The job settles on the engine server's numbers, the round's scores are in, and the match plays on to the next round's jobs.

Before the fix it fails at step 4: "the lobby's timer fired 100 times at 1028050 (judgeTick), always in the past". After the fix it passes. I reverted the fix by hand once and saw it fail again.

## Checks changed (old → new)

None removed or changed. One check was added (above), and the ring harness's `advance` gained the spin guard. Every existing test that uses the harness still passes with it.

## Tests run

- `npm run typecheck`: clean.
- `npx vitest run packages/server/test/judges-audit.test.ts packages/server/test/judges.test.ts packages/server/test/lobby.test.ts packages/server/test/lobby-do-judges.test.ts packages/server/test/judge-replays.test.ts`: 128 passed.
- No e2e was run locally. `lobby.ts` is a shared foundation, so the PR's e2e run covers every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
