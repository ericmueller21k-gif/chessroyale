# Flake: live-window.spec.ts:24 (main, Dec 2). Opus, high. About 45 minutes

Main's run on cbd12ee6 (run 46890373017, job 143496526418, desktop) turned red: `e2e/live-window.spec.ts:24` passed only on its retry.
At line 48, after `page.setViewportSize({ width: 1024, height: 768 }); await page.goto("/")`, `getByRole("button", { name: "PLAY",
exact: true })` wasn't found within 5 s ("element(s) not found", not hidden). The next main run (4ce98634) passed. Find the cause and fix
it there (CLAUDE.md: a flake is fixed at its cause, never a longer timeout or a retry): e.g. home's first paint at 1024 px under load (a
lazy chunk, the front door's loading state, a sheet or notice over home: PR 11's Handbook, AntiCheat or a points-back notice), or the test
reading before the app's ready signal other specs wait for. Reproduce under CPU throttling (CDP `Emulation.setCPUThrottlingRate`) and
`--repeat-each`, under the shared e2e lock (`flock /tmp/e2e.lock`); if it won't reproduce, run it many times on GitHub's runners (batch.yml
takes a script path; docs/areas/ops.md). If it's a real app bug, write the story in docs/history/lessons.md and its rule in
.claude/LESSONS.md. Branch `claude/flake-live-window` from main. Push `notes/pr-body.md` (found, fix, proof N of N before/after, checks
changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
