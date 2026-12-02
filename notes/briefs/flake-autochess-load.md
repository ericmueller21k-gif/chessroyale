# Flake: autochess's page didn't appear within 5 s on main (phone). Opus, medium. Fix the cause

On main c6e216d9 (run 46812758307, shard job 143227065715:
`gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/143227065715/logs`), `e2e/autochess-board.spec.ts:559` `[phone]` failed once
and passed on its retry, which turns main red (FLAKY_RED). It failed at its first line after `page.goto("/autochess?seed=9&intro=0")`:
`.ac-root` not found within 5 s. Find why the autochess screen can take over 5 s to show on CI (a lazy chunk, an engine or a picture
loaded before the first paint, the shard's load?) and whether other autochess specs wait for it differently (a shared helper that waits
for the screen properly). If the screen itself waits on something it shouldn't before it draws, fix the app (players on slow phones
see that too). Otherwise give this spec the shared wait the others use. Never just raise the timeout without a reason.
Branch `claude/flake-autochess-load` from origin/main. Run the spec 5 times locally on phone under the e2e lock. Typecheck. PR body to
`notes/pr-body.md` (the cause, the fix, checks changed old → new). Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 3 lines.
