# Brief: #1204's red e2e: ranked 1 v 1's judge answers "Not found"

Model Opus, effort xhigh (coins, rewards and fair play's judge; full lane). Read `notes/briefs/rules-common.md` first.
PR #1204 "Solo pays little", branch `claude/solo-pay-server-bosses-1`, head `cbbc8384` (push there; merge main in if behind, never rebase
or force-push). Its review: `review/solo-pay-1`; its last fix brief: `notes/briefs/solo-pay-1-fixes.md`.

`e2e/fairplay.spec.ts:333` (ranked 1 v 1: a cheating account's games put it in the silent pool) failed on desktop on both tries, fast:
https://github.com/ericmueller21k-gif/chessroyale/actions/runs/47176245984/job/144506729471. At line 383,
`POST /api/1v1/judge` answered `{ message: "Not found" }` instead of `{ ok: true, settled: false }`. Main's full run passed it. The PR
changes `packages/server/src/api.ts` (6 lines) among others.
1. Reproduce locally on desktop from the PR's head and on main. Find why the judge can't find the game: a route the PR moved or
   guarded, a game record the PR no longer writes (ranked 1 v 1 results are online, not device games: they must keep paying and being
   judged as before), or the test's setup calling a route the PR changed.
2. Fix the cause. If the PR changed a route on purpose, the app and every caller follow it; the spec changes only if the old call was
   wrong, and the PR body says so (fairplay.spec is fair play's guard).
3. If main fails too, stop and report.
Prove it: fairplay.spec.ts:333 on desktop and phone, 5 times each; typecheck; server unit tests. Push, add a line to
`notes/pr-body-solo-pay-1.md` on `claude/director-notes`, report in a few lines. Don't open PRs or wait on CI.
