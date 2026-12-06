# Town engine, PR 1: walls from the scene (Dec 6)

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **high** (drawing and the frame loop).
Nobody answers questions while you run: make the calls yourself, write each one down, keep going. Don't message the director: it reads
your branch.

Eric (Dec 6): "i honestly care most about this town not being laggy any more its a joke"; the lag is on his laptop on battery; "it doesnt
matter which device it is, good code will fix the issue." Same pixels: the town must look exactly as it does now.

**Read first:** CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/town-square.md`, then **the plan**:
`git show origin/claude/director-notes:notes/town-engine-plan.md`. You build its **PR 1, "Walls from the scene"** (the foundation:
`town/scene.ts` and `town/scene-gl.ts`, every wall drawn from its slots with this frame's plan numbers, its cut out of the light layer
from the same run, the old path kept under `?scene=cpu`), exactly as the plan's section 2 and its PR 1 row describe. Glows and signs stay
on the CPU path in this PR. Build it so PRs 3 and 5 (roofs and signs, props) plug into the same scene without reworking it.

**Base:** the render pass isn't merged yet (PR #1311, branch `claude/town-render-pass`). Branch `claude/town-engine-walls` from
`origin/claude/town-render-pass`, and once #1311 merges into main, `git merge origin/main` (merge, never rebase; never force-push).
`npm ci` once. Push after every real step. Run `node scripts/impact.mjs <files>` before you start and `--diff` before each push.
Another helper may still be pushing to `claude/town-render-pass` (the see-through buildings and the signs): stay out of those fixes; if
your work and theirs touch the same lines, merge and keep both.

**Prove it:**
- **Same pixels:** `scripts/town-render-stills.mjs`, this branch vs its base, by day, dusk, night and in snow, at a camera turn: 0
  changed pixels beyond float32 rounding (say how many and where). `?scene=cpu` draws the old way.
- **Faster:** `scripts/town-render-pass.mjs` at 1360 x 948, DPR 2 (add the `dpr=` argument the plan names if the script lacks it), CPU 1x,
  2x and 4x, day and night, before and after taken in turn (medians of 3). The buildings' part and our frame, before -> after.
- Checks: `npm run typecheck`; the app's town unit tests you touch (`packages/app/test/town-*.test.ts`); the town's e2e specs
  `town-street-render`, `town-rows`, `town-street`, `town-tags`, `town-controls`, `town-street-load`; the town's `@perf` specs once at the
  end (`npx playwright test e2e/perf.spec.ts --grep "Chess Town" --project phone`). Never skip, loosen or delete a check. A guard test in
  `docs/rules/eric.md` changes only with Eric's OK: if the work needs one changed, stop that part and say so.

**Output:** the area page's "Render" section updated, a decision note `docs/decisions/2026-12-06-town-engine-walls.md` (the calls you
made), and the PR body `notes/pr-body-town-engine-walls.md` on your branch (the before -> after table, the stills check, checks changed
old -> new). Stills in `notes/assets/town-engine-walls/` (about 6), never under `docs/`. Commit messages end with only
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Never print environment variables or
keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor. Big output to a file. Aim for a day's
work done well; if time runs out, push what's done and say what's left. End with a 5-line report.
