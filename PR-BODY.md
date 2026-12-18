Follow-up to #1508 (round 2's delta review: S-a, N-1, N-3, N-4, N-5). Branched from #1508's head (e5051c05), which merges first. If #1508 has merged by then, merge `main` into this branch (no rebase).

## What changed

`packages/server/src/lobby.ts`:
- **S-a: a job short of judges takes back the devices that dropped it.** Before this change, a device that came back while its job was full stayed idle when the job later became short but not empty. Its partner's answer was then used alone, and during the engine server's rest that failed the job closed for every device given it, including the honest one that had come back. Now `settleTask` tops the job up (`topUp`) from the connected devices in `mayReturn` before it decides anything. Each one gets the job again in the window it had. The top-up runs only where a drop draws nobody: `replaceJudge` has already been tried (`judgeGone`, `judgeTick`, or an answer that doesn't hold together), or it isn't called by design because someone has answered. The top-up never draws a new device, so round 2's S1 cycle can't come back. The nobody branch's hand-out loop was replaced by the top-up, and that branch now only waits while `mayReturn` is non-empty.
- **N-1, N-4:** the hand-out is capped at `want` and takes the device whose window ends latest first. Ties keep `tried` order.
- **N-3:** `mayReturn` leaves out a device that is benched or at its `uncheckedJobs` limit. This is the same rule `judgeDevices` uses for a draw, now shared as `mayJudge`. So the hand-out never makes such a device a job's only judge, and the job doesn't wait for one. A late answer (`judged`'s `back`) follows the same rule. Without it, a benched device could answer the job it had and become the only judge that way.

Docs:
- **N-5:** `docs/decisions/2026-12-18-flat-rounds-unvouch.md` and `docs/areas/engine.md` now say the `unscored` line shows only when a round or job nobody scored was the match's first unvouch reason (`unvouch` keeps the first; the results check it).
- `docs/areas/engine.md` describes the top-up and the benched rule in the judging paragraph, and its tests line names the new tests.
- New decision note: `docs/decisions/2026-12-18-judge-topup.md`.

## Player-visible changes

None. This is server judging only. Fewer honest players are marked unaudited (paid as a solo game) after a blip during the engine server's rest.

## Checks changed (old → new)

No existing check was changed or removed. Three were added to `packages/server/test/judges-audit.test.ts`, in "the review of #1508":
- **S-a:** with k=3, a drops (c drawn), a comes back, the server rests, and c drops. The job goes to `[b, a]`, in a's old window, and their answers agree. Nobody is marked unaudited. The test covers both orders: b answering before c's drop, and after.
- **N-1, N-4:** with k=5, three drop-and-return swaps, then d and e drop. c (latest window) gets the job first, and exactly 2 devices get it again.
- **N-3:** with k=3, a is benched (or at its `uncheckedJobs` limit) after coming back, then b and c drop. a isn't given the job, and its answer isn't heard. The job waits out b's and c's windows and then settles as nobody.

The existing test "S1 (round 2): a judge back while a replacement had its place gets the job again once nobody else is on it" passes unchanged. Its device now gets the job a step earlier, when the job first goes short.

## Tests run

- `npm run typecheck`: clean.
- `npx vitest run packages/server/test/judges-audit.test.ts packages/server/test/judges.test.ts packages/server/test/lobby.test.ts`: 131 passed.
- Each new test fails on e5051c05's `lobby.ts`: S-a and N-1 because the job stays `[b]` / `[e]`; N-3 because a is handed the job alone.
- N-1 also fails with the cap removed (4 devices get the job) and with the sort removed (p4 is chosen before p3).
- `node scripts/impact.mjs --since e5051c05`: `lobby.ts` is a shared foundation, so CI runs every e2e spec. No guard test was touched.
- No sim was run, per the brief. The engine page's rule "a judge change comes with a sim's before/after" is the director's call here. This change only affects jobs whose judges drop and come back.

## Lane

Full (fair play, server judging): add the `full-e2e` label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1sqNBJtpUConSxgE
