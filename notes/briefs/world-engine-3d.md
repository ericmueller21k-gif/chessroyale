# The world engine: Chess Town on Three.js (Dec 6, night)

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). **Fable, effort high** (Eric, Dec 6, night: "I'm
done fucking around, this is a fable job at this point for the engine, on high"). The foundation every future world is built on. Nobody answers questions while you run: make the calls yourself, write each one down, keep going. Don't message the
director: it reads your branch.

## Why (Eric's words, Dec 6, night)
- "i honestly care most about this town not being laggy any more its a joke" (his laptop, on battery); "good code will fix the issue."
- The buildings near the camera look like "4 lines drawn"; they "should be filled", solid "straight blocks" running to the bottom of the
  view, "no disappearing effect", "should not cause any drops"; a building is an object with a "fillable" switch; "3 buildings could just
  be one in coding terms, if the inner walls are shared."
- "we're effectively building our own engine for the town and maybe that's why it's taking so long to get right? Like instead of just
  using blender or something or a normal game engine?"
- **"The key is we can build on what we're building here, the future may be full size maps, dungeons."**

Today's town draws with a hand-made painter's-order engine (`packages/app/src/town/render.ts`, `paint-gl.ts`, `boxes.ts`, …): no depth
buffer, no near-plane clipping, every strip and face built on the CPU each frame. That is the root of the see-through buildings, the
paper-thin fronts and slanted cuts near the camera, the gaps, and the lag. The director's call (recorded by you in the decision note):
**replace the drawing layer with a real 3D engine, Three.js**, as a general **world engine** the town is the first world of.

## Eric's standing rule for this job (Dec 6, night)
"if things shift a bit it's fine if it's for the best, pixel by pixel doesn't need to be a hard rule if a change is better for
optimization, especially if it makes the engine easier to build." Don't chase the old renderer's pixels. Use the standard Three.js way
(depth buffer, normal lighting and fog, alpha-tested pixel-art sprites, simple materials) wherever it's simpler or faster; drop the old
painter's tricks (partial-alpha fades near the camera, per-strip cuts, haze strips) where the engine gives a cleaner equivalent. It must
read as the same town, look as good or better (crisp pixel art, solid buildings, no gaps). Name the visible changes.

## What to build (branch `claude/world-engine`, from `origin/main`)
1. **`packages/app/src/world/`: the engine, generic.** A world is data: a ground (tiles or a heightless plane with its texture), blocks
   (closed boxes: footprint, height, a front/side/back texture each or a plain fill, a roof kind; `fill` on by default; touching
   buildings in a row = one block with shared inner walls absent, a step wall only where heights differ), sprites (props: trees, lamps,
   benches as camera-facing or fixed quads with pixel art), figures (players, bots, bosses: sprites that move), lights (day, dusk, night:
   lit windows and lamps), weather (snow as one GPU particle system). Nothing in `world/` knows about the town: maps and dungeons later
   are other data. Depth buffer on; Three.js clips at the near plane; frustum culling; static geometry merged or instanced once at load;
   per frame only the camera and the moving figures change. Pixel art stays crisp: `NearestFilter`, no mipmaps blur (or nearest mips),
   the existing atlas/art reused (the town's bake: `town/bake*`, `buildings.ts`, `home-boxes.ts`, the props' art).
2. **`packages/app/src/town/world-town.ts`: the town as a world**, built from the town's existing data (`town/plan.ts` `PLAN`,
   `rows.ts`, `street.ts` `withRows`, `boxes.ts` geometry and art, the props, the park, the Colosseum, the homes and their signs). Same
   map, same buildings, same art; solid blocks by construction.
3. **Wired into the town screen behind a switch:** `/town?engine=3d` draws with the world engine; without it, the old renderer as today
   (nothing changes for anyone else until Eric says so). Keep the town's logic (`world`, movement, `turn.ts` chase camera, `feel.ts`
   numbers, taps to walk, the bots, bosses and walkers, other players) and feed their positions to the engine. Match the camera's feel:
   the same chase camera, zoom steps, field of view as close as the old projection allows. Names/tags, the chat bubble, the edge chips
   and the minimap may be an HTML overlay positioned from the engine's projection; anything not wired yet tonight is listed.
4. **Three.js**: an exact, older-than-two-weeks version pinned in `packages/app/package.json` (e.g. `three@0.170.0` and its types), loaded
   only on the town page (dynamic import) so home and games don't pay for it. Report its gzipped size.

## Order tonight (Eric tries it tonight on his preview copy)
1. The town drawn in 3D behind `?engine=3d`: ground, every building as a solid block with its art, roofs, props, you and the others
   moving, the chase camera, snow, day and night. **Then push and write `notes/PREVIEW-READY` (one line: the commit)**: the director puts it
   on https://chessroyale-preview.eric-mueller21k.workers.dev/town?engine=3d for Eric.
2. Measure: `?report` must work in 3D mode (our frame ms, and the GPU meter if `claude/town-gpu-meter` has merged), at 1360 x 948 DPR 2,
   CPU 1x/2x/4x, old vs 3D on the same walk (`scripts/town-render-pass.mjs` / `scripts/town-walk-frames.mjs`, adapted). Report the table.
3. Stills: the same places, old vs 3D (Seam Avenue both ways, the Smudgy's Art Gallery turn, the start view, night, snow): about 8 in
   `notes/assets/world-engine/`, never under `docs/`. Look at them yourself; every key size once at the end
   (`node scripts/key-sizes.mjs <out.png> "/town?engine=3d"`).
4. Then the rest: overlays, taps (`pick`), the park's tables, what's missing, in the order a player would notice.

## Design doc first, short
Before code, write `docs/decisions/2026-12-06-world-engine.md` (about a page): the call and why (Eric's words above), the module map
(`world/` vs `town/`), what the engine owns and what the game owns, how a future full-size map or dungeon plugs in (data, streaming by
chunks), and what changes in the look (depth-buffer edges instead of the painter's partial-alpha fades; name it). Update it as you go.

## Rules
CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md` (a guard test changes only with Eric's OK: stop that part, say so),
`docs/areas/town-square.md`. Old path untouched by default: the town's e2e specs must pass as they are; add an e2e smoke for `?engine=3d`
(it draws, you walk, no errors) and unit tests for the world data (blocks closed, rows merged, step walls). `npm ci` once. Push after every
real step. `node scripts/impact.mjs <files>` first, `--diff` before each push. Commit messages end with only
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Never print environment variables or
keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor; a local server restarts on a fresh port,
never pkill. Big output to a file. Output: the PR body `notes/pr-body-world-engine.md` (what changed, what's next, the table, checks).
End with a 5-line report.
