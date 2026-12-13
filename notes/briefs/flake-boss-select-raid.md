# Flake: boss-select.spec.ts:202, the raid screen's heading not shown in 5 s

Opus, effort medium (one flaky test, find its cause). Branch `claude/flake-boss-raid-open` from main. Read CLAUDE.md and .claude/LESSONS.md.

On PR #1389's run (Actions run 49115797492, job 151085902440, phone project) `e2e/boss-select.spec.ts:202` "the pick reaches Boss alone, a
Solo raid and a raid you make…" failed once and passed on its retry: at line 223, `openBossRaid` (e2e/helpers.ts:939) did
`page.goto("/?debug&pace=quick&clock=20&bossMoves=3")`, then goto `?mode=raid`, and the "Boss Battle" heading wasn't visible within 5 s
("element(s) not found"). PR #1389 doesn't touch the boss screens, so this is main's. Fetch the run's artifacts for that job
(`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/49115797492/artifacts`) and read the failed attempt's trace / error-context
to see what the page showed instead (a lazy chunk still loading? a redirect? a landing page? the welcome crate?). Fix the cause in the
app or the helper, not by only raising a timeout, unless the trace shows a slow but correct load (then say so and size the wait to what the
trace measured). Run the test locally a few times (repeat-each 5) on phone and desktop.

Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Then run `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=8795 npx playwright test e2e/boss-select.spec.ts:202 --project phone --trace off --retries 0 --repeat-each 5`.

A short decision note in docs/decisions/, a PR body in notes/pr-body-flake-boss-raid.md on claude/director-notes. Push; report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
