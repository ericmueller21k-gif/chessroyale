# Brief: two flaky e2e tests, fixed at their cause (Dec 19)

Rule (CLAUDE.md, "Fix the cause, not add a checker"): find why each test sometimes fails and fix that cause (in the app or in how the
test waits), never a longer timeout, a retry or a skip. A guard test in docs/rules/eric.md may change only in how it waits or measures.

1. `e2e/profile.spec.ts:787` [phone], "buying coins through Stripe (PR 8): the test-mode line and card, Pay goes to Stripe's page; back
   at /shop?paid=… the pop-up …". Flaky (failed then passed on retry) on PR #1534's run 50526906947-ish on head 4cf4985a4, Dec 19. Get the
   failed attempt's error from that run's shard log (`gh api repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=4cf4985a44dffbf72b37f996076339621314d324`,
   then its jobs; logs via `gh api repos/…/actions/jobs/<id>/logs`).
2. `e2e/town-street.spec.ts:122`, the walk to Ginger Igloo's door. Flaky on PRs #1536 and #1546 (Dec 19). Find its failed attempts the
   same way (search recent e2e runs' `result` job output for "town-street.spec.ts:122").

For each: read the failed attempt's error and trace, reproduce if you can (`flock /tmp/e2e.lock npx playwright test <spec> -g "<name>"
--trace off --retries 0 --repeat-each 10`, after `npm run build -w packages/app`), find the cause, fix it, and show the repeat run passing.

Opus, effort high. Work on branch `claude/flakes-dec19c` from origin/main. Push at each real step. A decision note of about five lines
(`docs/decisions/2026-12-19-flakes-stripe-igloo.md`). Don't open a PR. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with
send_message: each cause, each fix, the repeat runs, checks changed (old → new), and a short PR body file outside `docs/`.
Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars, list processes or read auth files.
Wait with one foreground `timeout 590 bash -c 'until ...; do sleep 30; done'`. American English. Aim for about an hour.
