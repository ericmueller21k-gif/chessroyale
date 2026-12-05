# Main red: town-street-render.spec.ts:258 passed only on its retry. Opus, high. Fix at its cause, one PR

Main's run on 1c66c76b (e2e run 47506946287, shard 15, phone) had one flaky test: "the street town's WebGL context lost: … twice in a minute
too …" (e2e/town-street-render.spec.ts:258). Its first try failed at :298, `expect.poll(async () => (await paint())?.lost, { message:
"back" }).toBe(false)`: after `loseContext()` then `restoreContext()` and the `webglcontextrestored` event, `__townPaint().lost` stayed
true for the poll's 5 s. It passed on the retry. The same test failed twice on PR #1263's runs earlier today (Dec 5), so it is not rare.
Main stays red until it's fixed: on main a test that passes only on its retry turns the run red (CLAUDE.md, "Test lanes").

Read CLAUDE.md, `notes/briefs/rules-common.md`, `docs/areas/town-square.md` (the street town, its WebGL renderer, context loss and
the Nov 13 rule this test guards), `.claude/LESSONS.md`. The trace is in that run's shard-15 `e2e-report` artifact (gh api
repos/ericmueller21k-gif/chessroyale/actions/runs/47506946287/artifacts).

Find **why** the town can stay "lost" after the context is restored: e.g. a restore handler that waits on something slow or a frame
that never comes (a hidden page, a paused loop, rAF throttling under load), the restore racing the 5 s "not back" timer, a second lost
event, or textures re-made asynchronously with `lost` cleared only at the end. Decide whether it's the game (a real bug a player would
hit: fix the code) or the test reading too early (then make the test wait for the thing the game actually does, never just a longer
timeout or a retry). Fix the cause; never skip, quarantine or loosen what Eric's rule asks. Reproduce first (loop the test locally under
CPU load, e.g. `--repeat-each 20` with a busy loop beside it, under the shared e2e lock, `--trace off --retries 0`), then show the
same loop passing after the fix.

Branch `claude/flake-town-webgl-back` from main. A decision note of about five lines (`docs/decisions/2026-12-05-town-webgl-back.md`),
the story in `docs/history/lessons.md` if a lesson comes of it. PR body to `notes/briefs/flake-town-webgl-back-pr.md` on
claude/director-notes (pull --rebase before pushing). Report to the director with send_message (session_01JuCWRuPpvjpkJLcU3sM3cR) in a
few lines. Don't open the PR or wait on CI. Commit messages end only with the Claude-Session line.
