# Flake: chandy.spec.ts:228, his first capture never came (no lockOn in 8 moves)

Opus, effort high (a boss test flake; the boss's brain may be involved). Branch `claude/flake-chandy-lockon` from main. Read CLAUDE.md,
.claude/LESSONS.md and docs/areas/bosses.md (Chandy's part).

On main's run for 8e3ed1fa (Actions run 49133854485, phone project) `e2e/chandy.spec.ts:228` "his first capture: the crosshair locks onto
your piece…" failed once and passed on its retry: at line 271 `expect(s.kinds).toContain("lockOn")` got `[]`: no power event at all after
the loop at line 269 (up to 8 of your moves, each preferring a piece he can take for free). So in 8 moves he never captured, or the loop
found no hanging move, or the events were missed. The battle runs `brain=stockfish&power=lockon`. Fetch that job's artifacts
(`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/49133854485/artifacts`; find the shard that ran chandy) and read the failed
attempt's trace/error-context: the moves played, whether `hangs` matched, what he played instead. Fix the cause (the test's picker, the
test switch that should make him take as soon as he can, or a real bug in the power), not by only adding moves, unless the trace shows a
correct but slow path (then say so and size it to what you measured). Run it locally a few times (`--repeat-each 5`, phone).

Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Then run `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=8797 npx playwright test e2e/chandy.spec.ts:228 --project phone --trace off --retries 0 --repeat-each 5`.

A short decision note in docs/decisions/, a PR body in notes/pr-body-flake-chandy-lockon.md on claude/director-notes. Push; report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
