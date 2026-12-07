# Town tonight: the common part of every town engine brief (Dec 6, night)

Eric (Dec 6, night): "I want this town done tonight with the optimized code and new look, not fully tested that's fine to run overnight
etc but I wanna test it on the test url and have it feel right and not lag finally, and then the new code gets sent to neon one last
time." Earlier: "i honestly care most about this town not being laggy any more its a joke"; the lag is on his laptop on battery; "good
code will fix the issue."

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **high**. Nobody answers questions while
you run: make the calls yourself, write each one down, keep going. Don't message the director: it reads your branch.

**Read first:** CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/town-square.md` (Render), and the plan:
`git show origin/claude/director-notes:notes/town-engine-plan.md` (section 2, the core engine, and your PR's row in section 3).

**Base:** branch from `origin/claude/town-engine-walls` (PR 1: `town/scene.ts`, `town/scene-gl.ts`, walls on the GPU; it merges to main
tonight: then `git merge origin/main`; merge, never rebase or force-push). Other helpers run beside you tonight on their own branches:
closed blocks (`claude/town-closed-blocks`: rows as solid blocks, walls and roofs near the camera), the GPU meter
(`claude/town-gpu-meter`), and the other engine PRs. `render.ts` is shared: keep your edits to it small and in your own functions so the
director's merge of all of them into `claude/town-tonight` is clean; if your work collides with another branch's, merge theirs and keep
both. `npm ci` once. Push after every real step. `node scripts/impact.mjs <files>` first, `--diff` before each push.

**Speed order tonight:** 1) make it work and look right; 2) measure; 3) push and write `notes/PREVIEW-READY` (one line: the commit) on
your branch, so the director puts it on Eric's preview copy tonight; 4) then the checks, which may run on overnight.
- **Look:** stills against stills (`scripts/town-render-stills.mjs`, your branch vs its base: day, dusk, night, snow, a camera turn):
  0 changed pixels beyond float32 rounding except a change your PR's row names. About 6 stills in `notes/assets/<your-job>/`, never under
  `docs/`. Look at them yourself.
- **Faster:** `scripts/town-render-pass.mjs` at 1360 x 948, DPR 2, CPU 2x and 4x, before and after in turn (medians of 3): your part
  and our frame, before -> after.
- **Checks (after PREVIEW-READY):** `npm run typecheck`; the town unit tests you touch; e2e `town-street-render`, `town-rows`,
  `town-street`, `town-tags`, `town-controls`, `town-street-load` and any spec your files map to (impact.mjs); the town `@perf` specs
  once. Never skip, loosen or delete a check; a guard test in `docs/rules/eric.md` changes only with Eric's OK (stop that part, say so).
- `?scene=cpu` (and `?ground=cpu`) still draw the old way until the plan's PR 7 clean-up, which is the director's call after Eric's OK.

**Output:** the area page's Render section (your part), a short decision note `docs/decisions/2026-12-06-<your-job>.md`, and the PR body
`notes/pr-body-<your-job>.md` (what changed, player-visible, the before -> after table, checks changed old -> new). Commit messages end
with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Never print environment
variables or keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor; a local server restarts on
a fresh port, never pkill. Big output to a file. End with a 5-line report.
