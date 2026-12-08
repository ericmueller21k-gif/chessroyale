# World engine: neon's second audit, fixed (Opus, effort high)

Effort high: memory, the frame loop, loading and the engine's structure, for the town every player will use and every world after it.

**Start from** `claude/world-engine` (head f21d46875 or later; the world-engine-finish helper has stopped). Work on that branch.
Read `notes/world-engine-audit-neon-2.md` (on `claude/director-notes`) whole; it reviewed ddedfd71. Read the town page's "The world
engine" and "Building on the world engine", `.claude/LESSONS.md`, `docs/rules/eric.md`. `node scripts/impact.mjs` on your plan.
The director confirmed #1 in the code (`Engine.draw`'s `this.anims` adds update ranges every frame with no visibility check or clear).

**Eric (Dec 7):** fix everything before it goes live, and make it efficient by default so a new building or dungeon "doesn't have
sloppy, slow code."

**Do, each at its cause, each verified (a unit check for logic, a measurement for cost):**
1. **Section 1, all six:** #1 off-screen update ranges (anims, `sprites().put`, `Tables.step`): no range piles up while a mesh isn't
   drawn; a unit check that ranges stay bounded across many frames with the mesh hidden. #2 the shared label atlas (tags, home names,
   bubbles, tails in one atlas, one draw) and the soft pass only for sprites with soft pixels (flag at build). #3 `Close3D` lets go of
   its canvases on DPR change and on leaving a statue. #4 figures and shadows past the fog rim are skipped before any work. #5 the load in
   slices under the loading card (yield between world, refill, meshes, pools); `bakePools` ping-pongs its buffers; `Uint16Array`
   emitted directly. #6 the remaining per-frame allocations in `town/engine3d.ts`.
2. **Section 2, the engine:** #1 a first-class dynamic atlas for game-owned art (`figure`, `label`, `own`): dressed pawns and any new
   enemy or effect share it, so a crowd isn't one draw a figure. #5 picking and occlusion move into `world/` (a `WorldIndex` built from
   `WorldData`), the town using it. These two are what every next world needs; do them now.
   **Not now** (no world uses them yet, so they'd be untested code; Eric, Dec 8: "you can make those changes" to this split): #2 depth-tested ground and a ground sized from the fog, #3 interior
   blocks and per-wall cutaway, #4 dynamic point lights, #6 `setWorld`. Write each, with neon's reason and fix, in the town page's
   "Building on the world engine" under "Before the first room or dungeon", so that job starts with them.
3. **Section 4 (pixels): Eric said yes (Dec 8, ~12:30 a.m. Central).** Shadows fade with the fog, as neon describes (`FLAT_FS`).
4. Measure before and after (`scripts/town-render-pass.mjs`, night, looks on; `@perf` town specs): draws (neon expects about 15 to 25
   fewer), triangles, our code ms, the longest load task. The leak e2e still level; add a long-session check that the update-range
   count stays bounded walking away from the park and back.
5. **The six town `@perf` specs** (perf.spec.ts :642 x2, :704, :749, :760, :1017) fail on the engine: they read the old renderer's
   picture service and atlas (null under the engine). Point each at the engine's equivalent (list old -> new), and look at the one
   that finds baked files still open: if it's decoded pictures held for nothing under the engine, let them go (neon's "known" list).
   Run them: `npx playwright test --grep @perf --project phone` and the computer project.
6. Every key size at night; one phone and one computer still under `notes/assets/world-engine-audit-2/`.

**Lane:** full (`full-e2e`). A short decision note (under 250 words). Push at each real step. `node scripts/impact.mjs --diff` before
the last push. Update the branch's `notes/pr-body.md` (40 lines at most, one body for the branch), push, send the director a short
message (session_01JuCWRuPpvjpkJLcU3sM3cR, claude-code-remote send_message) and stop. Don't open a PR or wait on CI. Commits end with
only `Claude-Session: <your session URL>`, no Co-Authored-By. American English and words.
