# Brief: #1210's red e2e: the crate strip moves before its 400 ms still

Model Opus, effort high (animation timing; targeted lane). Read `notes/briefs/rules-common.md` and .claude/LESSONS.md first.
PR #1210 "Never wait forever", branch `claude/app-timeouts`, head `bdd61669` (push there; merge main in if behind, never rebase or
force-push). It changed `packages/app/src/lazy.tsx` (a screen that didn't load says so), `account.ts`, `stale.ts`, the service worker.

`e2e/crate-banner.spec.ts:15` failed on phone on both tries (shard 3):
https://github.com/ericmueller21k-gif/chessroyale/actions/runs/47170572491/job/144485985727. `expectOpeningStart` (e2e/helpers.ts:1200)
wants the strip still for 400 ms (>= 380) from its first frame shown to its first move; it measured 377 and 364. Main passed it.
1. Reproduce locally on phone from the PR's head and on main. Watch it frame by frame (`npm run frames:boss` style capture, or the
   test's own frames) to see whether the strip now shows later than the still timer starts (e.g. `lazy.tsx` mounts the screen, the
   timer starts, and the strip paints a frame or two later).
2. Fix the cause in the app: the still is counted from what the player sees. Never loosen the check (it's the crate-open timing Eric set).
3. If main fails too, stop and report.
Prove it: the test 10 times on phone (`--repeat-each 10`), typecheck, app unit tests. Push, add a line to `notes/pr-body-app-2.md` on
`claude/director-notes`, report in a few lines. Don't open PRs or wait on CI.
