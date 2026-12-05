# Flaky: a pinch walked the pawn (town-controls.spec.ts:599). Opus, high. Fix at its cause, one PR

PR #1274's run (e2e run 47517885424, shard 15, phone; #1274 touches only ranked server code) had one test pass only on its retry:
e2e/town-controls.spec.ts:514, "the zoom pair greys at each end, … a pinch steps the zoom …", failing at :599
`expect(await you(page), "no finger of a pinch walks you").toEqual(at)`: after three CDP two-finger pinches, the pawn had walked.
Eric's rule (Dec 4, #1234): neither finger of a pinch walks you or turns the view. A pinch that walks the pawn is a real bug a player
would hit on a phone, if it happens outside the test: find out which.

Read CLAUDE.md, `notes/briefs/rules-common.md`, `docs/areas/town-square.md` (the street town's controls: taps, pinch, the zoom pair),
`.claude/LESSONS.md`. The trace is in that run's shard-15 `e2e-report` artifact (gh api
repos/ericmueller21k-gif/chessroyale/actions/runs/47517885424/artifacts).

Likely suspects: a touchstart seen as a one-finger tap before the second finger is counted (both fingers arrive in one CDP event, but a
busy main thread may split handling), a touchend/pointerup after the pinch read as a tap, pointer events and touch events disagreeing,
or a tap queued before the pinch began that lands late. Reproduce first (loop the test locally under CPU load, e.g. `--repeat-each 20` with
a busy loop beside it, under the shared e2e lock, `--trace off --retries 0`), fix the game if it's the game (a pinch never walks, however
the events arrive: a real phone lifts its fingers one at a time too), and show the same loop passing after. Never loosen what the rule asks.

Branch `claude/flake-town-pinch-walk` from main. A decision note of about five lines (`docs/decisions/2026-12-05-town-pinch-walk.md`);
the story in `docs/history/lessons.md` if a lesson comes of it. PR body to `notes/briefs/flake-town-pinch-walk-pr.md` on
claude/director-notes (pull --rebase before pushing). Report to the director with send_message (session_01JuCWRuPpvjpkJLcU3sM3cR) in a
few lines. Don't open the PR or wait on CI. Commit messages end only with the Claude-Session line.
