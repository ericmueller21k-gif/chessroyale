# Town: closed blocks, every building solid (Dec 6)

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **high** (drawing and the frame loop).
Nobody answers questions while you run: make the calls yourself, write each one down, keep going. Don't message the director: it reads
your branch.

**Eric's words (Dec 6, his laptop, walking down a street):** near the camera "you can clearly see these buildings are just like 4 lines
drawn ... the easiest fix would cause 0 lag is just to ... fill all these buildings that are just straight blocks ... they should be
running all the way up to the bottom of this view ... On the right side, they should do the same. They don't need to have this
disappearing effect, and they should be filled ... it should not cause any drops ... if we can't find a fix, don't ship it." And: "if
something is coded as ... a building, then it's literally like a one-line change to say buildings that are coded get filled ... make the
building object something that has like a switch for fillable based on ... the 4 different sides of it, because they should be all
touching anyway ... there shouldn't be like random gaps in these buildings or any like built structure."
He's waiting to try it on his preview copy; it's his top priority (town lag and look).

**Read first:** CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/town-square.md` (Render), the engine plan
(`git show origin/claude/director-notes:notes/town-engine-plan.md`), and **the earlier helper's findings**:
`git show origin/claude/town-solid-buildings:notes/pr-body-town-solid-buildings.md` (the cause, its whole-box rule, the Smudgy's Art
Gallery fragment, the three steps to ship) and its commits `5f606d412` (whole-box rule, WIP) and `73fc059ed` (`scripts/town-walk-frames.mjs`,
the frame-by-frame walk: use it). Don't take its signs commit; that's another job.

**Build** on branch `claude/town-closed-blocks` from `origin/claude/town-engine-walls` (the walls on the GPU; it merges to main soon:
then `git merge origin/main`, never rebase or force-push). `npm ci` once. Push after every real step. `node scripts/impact.mjs <files>`
first, `--diff` before each push.
1. **The building's switch:** a box (`boxes.ts`, the box definition and its instance) has `fill` (Eric's "fillable"), default **on** for
   every building, home, shed and built structure. A filled box is a closed block: none of its four sides is ever a hole.
2. **Skipped sides:** today 98 of 188 boxes skip a side a neighbor covers (`coverSides`, `hideL`/`hideR`). A filled box draws that side
   whenever the covering neighbor isn't drawn this frame (or the camera can see it), with the side's art, or a plain fill in the wall's
   own color where there's none. Do it in the scene (the walls' slots on the GPU), not a per-frame CPU loop.
3. **Near the camera:** cut walls and roof faces cleanly at the camera's near plane (keep the part in front) instead of dropping a face
   with a corner behind it; keep "drawn whole or left out whole" only for what stands between the camera and you, so your pawn shows.
   No paper-thin fronts, no slanted cut above the ground, no floating roof, no shard at the screen's edge; buildings run down to the
   bottom of the view on both sides.
4. **Zero lag:** measure `scripts/town-render-pass.mjs` at 1360 x 948, DPR 2, CPU 2x and 4x, before and after in turn (medians of 3):
   our frame and the buildings' part must not grow beyond noise. If it does, find why and fix it; don't ship a drop.

**Prove it with eyes:** `scripts/town-walk-frames.mjs` walks (stops=1) on Seam Avenue both ways, the Smudgy's Art Gallery turn, the start
view's edge, and a street at night and in snow, base vs branch: stills in `notes/assets/town-closed-blocks/` (about 8, side by side),
never under `docs/`. Every key size once at the end (`node scripts/key-sizes.mjs <out.png> /town`). Look at each still yourself.
Checks: `npm run typecheck`; the town unit tests you touch; e2e `town-street-render`, `town-rows`, `town-street`, `town-street-load`;
the town `@perf` specs once at the end. Never skip, loosen or delete a check; a guard test in `docs/rules/eric.md` changes only with
Eric's OK (stop that part and say so).

**As soon as it looks right in your stills (before the full checks), push and write `notes/PREVIEW-READY` on your branch with one line
(the commit): the director deploys it to Eric's preview copy for him to try.** Then finish the checks.

**Output:** the area page's Render section, a decision note `docs/decisions/2026-12-06-town-closed-blocks.md`, the PR body
`notes/pr-body-town-closed-blocks.md` (what changed, player-visible, the before -> after table, checks changed old -> new). Commit
messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Never print
environment variables or keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor; to restart a
local server use a fresh port rather than pkill. Big output to a file. End with a 5-line report.
