Follow-up to #1508 (round 2's delta review: S-a, N-1, N-3, N-4, N-5), with its own review's fix round (B1, n1, n2, n5, n6). Branched from #1508's head (e5051c05), which merges first. If #1508 has merged by then, merge `main` into this branch (no rebase).

## What changed

`packages/server/src/lobby.ts`:
- **S-a: a job short of judges takes back the devices that dropped it.** Before this change, a device that came back while its job was full stayed idle when the job later became short but not empty. Its partner's answer was then used alone, and during the engine server's rest that failed the job closed for every device given it, including the honest one that had come back. Now `settleTask` tops the job up (`topUp`) from the connected devices in `mayReturn` before it decides anything. Each one gets the job again in the window it had. The top-up runs only where a drop draws nobody: `replaceJudge` has already been tried (`judgeGone`, `judgeTick`, or an answer that doesn't hold together), or it isn't called by design because someone has answered. The top-up never draws a new device, so round 2's S1 cycle can't come back. The nobody branch's hand-out loop was replaced by the top-up, and that branch now only waits while `mayReturn` is non-empty.
- **N-1, N-4:** the hand-out is capped at `want` and takes the device whose window ends latest first. Ties keep `tried` order.
- **N-3:** `mayReturn` leaves out a device that is benched or at its `uncheckedJobs` limit. This is the same rule `judgeDevices` uses for a draw, now shared as `mayJudge`. So such a device is never put back on a job, and the job doesn't wait for one. A late answer (`judged`'s `back`) follows the same rule. Without it, a benched device could answer the job it had and become the only judge that way.
- **B1 (this PR's review): an open job is never left untimed.** `mayReturn` also decides what a waiting job is timed by (`armJudgeTimer`). When a device turned ineligible inside one `judgeTick` (another job settled as nobody could, an audit's timeout owed, a failed lone check), a job waiting only on it got no time. `alarm()` had already cleared the lobby's timer, so a Classic public match stayed in scoring for good. Now `armJudgeTimer` gives an open job with nothing left to wait for the time now, and `judgeTick` settles it at once. This is the reviewer's option (c). It was chosen over a second `settleTask` pass in `judgeTick` (b) because it is two lines and covers every path that arms the timer, while a second pass could itself leave an earlier job untimed. A path that turns a device ineligible outside `judgeTick` leaves the lobby's timer as it was, and that timer still times every open job.

Docs:
- **N-5:** `docs/decisions/2026-12-18-flat-rounds-unvouch.md` and `docs/areas/engine.md` now say the `unscored` line shows only when a round or job nobody scored was the match's first unvouch reason (`unvouch` keeps the first; the results check it).
- `docs/areas/engine.md` describes the top-up and the benched rule in the judging paragraph, and its tests line names the new tests.
- New decision note: `docs/decisions/2026-12-18-judge-topup.md`. It records B1's fix and n1 as accepted.
- `docs/areas/engine.md` says every open job has a time on the lobby's timer, and its tests line names B1's test.

## Player-visible changes

None. This is server judging only.

## Known and accepted

- **n1:** refusing a benched or at-limit device can settle a job as nobody could, marking its board's people unaudited, where before a lone check of that device's answer might have scored it. It takes a device benched or at its limit in the middle of a round, which is rare.
- **n3:** the speed samples of a topped-up device include its time away, since its window keeps its old start (`sent`). That device is measured as slower than it is for a while.
- **n4:** there's no top-up while the engine server checks one answer alone (a lone check). The lone check decides the job, and the late answer can still settle it first by matching.

## Checks changed (old → new)

No existing check was removed or had its assertions changed. One was renamed (n5): "S1 (round 2): a judge back while a replacement had its place gets the job again once nobody else is on it, in the window it had" → "… gets the job again as soon as the job is short, in the window it had". Its device now gets the job a step earlier, when the job first goes short. Four were added to `packages/server/test/judges-audit.test.ts`, in "the review of #1508":
- **S-a:** with k=3, a drops (c drawn), a comes back, the server rests, and c drops. The job goes to `[b, a]`, in a's old window, and their answers agree. Nobody is marked unaudited. The test covers both orders: b answering before c's drop, and after.
- **N-1, N-4:** with k=5, three drop-and-return swaps, then d and e drop. c (latest window) gets the job first, and exactly 2 devices get it again.
- **N-3:** with k=3, a is benched (or at its `uncheckedJobs` limit) after coming back, then b and c drop. a isn't given the job, and its answer isn't heard. The job waits out b's and c's windows and then settles as nobody.
- **B1:** Classic on `DEFAULT_SETTINGS` (8 jobs), 3 devices and a bystander in a public match with the engine server set up and no audits drawn. Six jobs are answered. j = [y, z] comes before j1 = [a, z], and a's account has one job unchecked. y drops at +1 s (a is drawn onto j), a and z drop at +2 s. At +15 s, one `judgeTick` settles j1 as nobody could, which takes a to its limit. j is then settled as nobody at once, everyone given it is marked unaudited, and the match leaves scoring.

## Tests run

- `npm run typecheck`: clean.
- `npx vitest run packages/server/test/judges-audit.test.ts packages/server/test/judges.test.ts packages/server/test/lobby.test.ts`: 132 passed.
- Each new test fails on e5051c05's `lobby.ts`: S-a and N-1 because the job stays `[b]` / `[e]`; N-3 because a is handed the job alone.
- B1's test fails on dd7e577's `lobby.ts`: j is never settled. A probe at that head showed the lobby's timer `null` and the phase still `scoring` 2 minutes later. It passes with the fix, and fails again with the fix reverted.
- N-1 also fails with the cap removed (4 devices get the job) and with the sort removed (p4 is chosen before p3).
- `node scripts/impact.mjs --since e5051c05`: `lobby.ts` is a shared foundation, so CI runs every e2e spec. No guard test was touched.
- No sim was run, per the brief. The engine page's rule "a judge change comes with a sim's before/after" is the director's call here.

## Lane

Full (fair play, server judging): add the `full-e2e` label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1sqNBJtpUConSxgE
https://claude.ai/code/session_01JuCWRtRHTxfgT4Qv2himi3
