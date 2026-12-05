# Flake: the Last Stand result's boss-to-pawn gap (Opus, medium)

PR #1277's e2e run 47559343054 (head 5e6aa01b, a PR that doesn't touch bosses or the result screen) had one test pass only on its
retry: `e2e/formats.spec.ts:235` on the **phone** project, "the God King's Last Stand (solo raid, ?laststand=1) ...", failing at
`formats.spec.ts:365`: "16 px between the boss and your pawn · Expected: >= 16 · Received: 12.5". That check samples every frame for
6 s on the result screen (ResultDuo, `docs/decisions/2026-11-09-boss-result-v2.md`). It's new: no earlier record in the notes.

Find the cause (fix the cause, never loosen or skip the check; CLAUDE.md "Fix the cause, not add a checker"):
- Download the run's trace/report artifact for that test (`gh api` REST only) and see which frame had 12.5 and what was on screen
  (attacking or not, the zoom, the hop).
- Decide whether the game really drew the boss 12.5 px from the pawn for a frame (a real layout/animation bug: fix it in the app) or
  the sampler measured a moment it shouldn't (e.g. a frame between attack and idle where `.rd-attack` was gone but the sprite not yet
  placed: fix the measuring so it reads what a player sees, and say why in the PR).
- Reproduce before the fix (repeat the test, `--repeat-each`, under the shared e2e lock, with CPU load if needed) and show it passing
  after, the same way.

Branch `claude/flake-last-stand-gap` from origin/main. Light lane if test-only, targeted if the app changes. A decision note of about
five lines. Commit messages end only with `Claude-Session: <your session URL>`. Don't open a PR: report the head, the cause, the fix,
the reproduction numbers, and a short PR body (what changed, player-visible changes, checks changed old → new).
