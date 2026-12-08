# HunChess 3D World Engine — Second Audit (`ddedfd71`)

**Scope:** Static review of commit `ddedfd71` (no physical GPU runs), cross-referenced against your headless Chrome measurements.
**Verdict on Audit #1 fixes:** Every finding from Sections 1–4 and your chosen Section 6 items (1, 3, 4) are cleanly fixed. Cutting lit windows to 3% and halos to real lights (`2,560 -> 23`) was a huge win—triangles dropped **3.3×** (`41.6k -> 12.6k`).

However, **draw calls stayed at 52–54** (up from 47), and the new ranged-upload code introduced a subtle **off-screen memory leak / stutter bug**. Below is the ranked breakdown: optimization & leaks first, then a critique of `world/` as a reusable engine for future maps and dungeons.

---

## 1. Optimization & Memory Leaks (Ranked)

### 1. Off-screen `anims` and `sprites().put()` leak `updateRanges` forever and cause stutter spikes
* **Where:** `packages/app/src/world/engine.ts` — `Engine.draw` (`this.anims` loop) and `Engine.sprites` (`put`); `packages/app/src/town/tables3d.ts` — `Tables.step`
* **What's wrong:**
  * Three.js only clears `BufferAttribute.updateRanges` when a mesh is actually rendered.
  * `Engine.draw()` updates `this.anims` for **all** animated static sprites/walls in the world—even when their chunk is culled (`mesh.visible === false`)—calling `a.uv.addUpdateRange(...)` without `clearUpdateRanges()`.
  * Likewise, `Tables.step()` keeps ticking 1 Hz clocks and sliding pieces on park tables even when the player is far from the park and the `stands` mesh is culled (`mesh.visible === false`), calling `a.addUpdateRange(...)` on every write.
  * While those meshes are off-screen, `updateRanges` grows unboundedly in memory (hundreds to thousands of `{ start, count }` objects over a session). The moment the player walks back into range, Three.js uploads thousands of duplicate ranges to the GPU in a single frame.
* **Cost:** Unbounded JS memory growth while away from animated props/park + sudden frame-drop spike when walking back into view (read from code).
* **Fix:**
  * For `this.anims`: associate each `Anim` with its chunk mesh (or track `dirty` per anim and only update/upload when at least one wrap copy of its mesh is `visible`).
  * For `Engine.sprites().put()`: either skip `addUpdateRange` when no copy in `boxes` is visible (setting a `fullUpload` flag for when it becomes visible again), or coalesce into a single `[minStart, maxEnd]` range via `clearUpdateRanges()` + `addUpdateRange(...)` each frame before render.
  * In `Tables.step()`: skip `pieceSprite`/`showClock` writes while the park is past the fog rim (resetting on return).
* **Risk:** Low.

### 2. 52–54 draw calls for only 12.5k triangles (per-label, per-pawn, per-ride-frame batches + redundant `soft` pass)
* **Where:** `packages/app/src/world/engine.ts` — `Engine.label`, `Engine.figure`, `mats.sprite`/`soft`; `packages/app/src/town/engine3d.ts` — `paintTag`, `paintName`, `paintBubble`
* **What's wrong:**
  * Even after cutting triangles by 70%, draw calls rose to 52–54. On a battery-throttled laptop or iPhone, 50+ draw calls with per-mesh `ShaderMaterial` switches is now a bigger CPU/driver cost than the 12.5k triangles.
  * Every visible name tag, home name, speech bubble, tail, dressed pawn, and active ride frame still has its own `HTMLCanvasElement` → its own `Texture` → its own `Batch` → **its own draw call**.
  * Every visible static `sprite` chunk is still drawn **twice** (`sprite` + `soft`), even when the chunk has zero semi-transparent pixels (`0.02 <= a < 0.9`).
* **Cost:** ~15–25 unnecessary draw calls and material/program state switches every frame (measured: 52–54 draws in audit table; breakdown read from code).
* **Fix:**
  * **Shared label atlas** (already on your known list—move to top priority): pack tags, home names, bubbles, and tail into one dynamic 2D canvas shelf-atlas → collapses all label draws into **1 draw call**.
  * **Filter `soft` sprites at build time:** during `townWorld` / `meshes`, only emit sprites that actually contain semi-transparent pixels into a `soft` mesh (can be flagged once from decoded pages or by prop kind).
  * **Longer term:** pack dressed pawns (`botArt`) into a small shared dynamic canvas atlas too, so a crowd of 20 bots is 1 draw call instead of 20.
* **Risk:** Low for `soft` filtering; medium-low for the shared label atlas (reset shelves on overflow or DPR change).

### 3. `Close3D` leaks quote/field/close-up textures on DPR change and after leaving a statue
* **Where:** `packages/app/src/town/close3d.ts` — `Close3D` (`arts`, `field`, `fine`); `packages/app/src/town/engine3d.ts` — `Town3D.resize`
* **What's wrong:**
  * `Town3D.resize()` forgets `this.labelArt` when `DPR` changes, but **never forgets `this.closeUp.arts` or `this.closeUp.field`**. Old-DPR quote canvases and their `Engine.labels` `Batch`/`Texture`/`ShaderMaterial` stay alive until leaving town.
  * `Close3D.fine()` passes `looks.closeDrawing(i)` to `engine.label()`, creating a permanent `Texture` + `Batch` + `ShaderMaterial` in `Engine.labels` that is never forgotten when the close-up closes.
* **Cost:** Minor VRAM + `Engine.labels` iteration overhead after viewing statues or rotating/zooming DPR (read from code).
* **Fix:** Add `Close3D.clear()` (calling `engine.forget()` on `arts`, `field`, and any active `fine` canvas) and call it on DPR change; optionally forget `fine`'s canvas once `c.e === 0` after leaving a statue.
* **Risk:** Very low.

### 4. Figures and shadows past the fog rim are still submitted and shaded
* **Where:** `packages/app/src/town/engine3d.ts` — `Town3D.draw` (bosses & people loops)
* **What's wrong:**
  * `edgeFade()` checks screen bounds (`[0, W] × [0, H]`), **not fog distance (`v.rim`)**. A bot or boss standing 20 squares ahead (past `v.rim = 16`) still projects inside the screen, so `Town3D.draw` submits its figure, warms its rider frames, and submits **2 shadows** into `flats`—only for `SPRITE_FS` to `discard` every pixel via `gone()`.
* **Cost:** Wasted CPU (`pose`, `shade`, `figure`, `warmRider`) and GPU vertex/fragment work on invisible far-away crowd figures (read from code).
* **Fix:** In `Town3D.draw`, skip bosses and people whose elliptic fog distance `(across / rimX)² + ahead² >= rim²` (before `shade()`, `put()`, and `warmRider()`).
* **Risk:** Very low.

### 5. 1.36–1.43 s main-thread load stall (`new Engine` + `meshes` + `bakePools` all synchronous)
* **Where:** `packages/app/src/town/engine3d.ts` (`startTown3D`), `packages/app/src/world/engine.ts` (`constructor`), `packages/app/src/world/blocks.ts` (`meshes`), `packages/app/src/world/lightmap.ts` (`bakePools`)
* **What's wrong:**
  * `startTown3D` runs `makeTownArt` → `pictureTones` → `townWorld` → `glowTones` → `new Engine` (`packAtlas` + `refill` + `meshes` + `bakePools`) → `signDecals` → `tableArt` in **one synchronous JS task** (measured: 1.36–1.43 s on 4×-throttled phone).
  * `bakePools()` allocates 2 extra full-grid `Float32Array`s (`to`) and `lit.slice()` inside its 2-pass spread loop instead of ping-ponging `sum` and `soft`.
  * `Engine` constructor copies every mesh's `Uint32Array` index buffer *again* into `new Uint16Array(d.index)`.
* **Cost:** 1.36–1.43 s frozen UI / stalled loading bar on slow phones (measured in audit table).
* **Fix:**
  * Yield (`await aFrame()`) between `townWorld`, `refill`, `meshes`, and `bakePools` (making `Engine` init either sliced or async).
  * In `bakePools()`, ping-pong `sum` and `soft` instead of allocating new `Float32Array`s per pass.
  * In `blocks.ts`, emit `Uint16Array` directly when `n <= 65535` to avoid the duplicate copy.
* **Risk:** Low.

### 6. Remaining per-frame JS allocations in `town/engine3d.ts`
* **Where:** `packages/app/src/town/engine3d.ts` — `Town3D.labels`, `Town3D.placeChips`, `Town3D.put`
* **What's wrong:**
  * `Town3D.placeChips()` allocates `order: number[]`, closure `d2`, closure `blocked`, and `[looks.keepClear, CHAT_BOX, MAP_BOX]` **inside `blocked()`** (which runs on every slide step of every chip every frame).
  * `Town3D.labels()` allocates a new `{ text, kind, x, y, alpha, w, h, size }` object per visible label and calls `town.people.indexOf(town.you)` twice per frame.
* **Cost:** Small steady GC pressure on CPU-throttled phones (read from code).
* **Fix:** Hoist `order` and the 3-element `boxes` array to instance fields; pool `labelsDrawn` entries (or only populate `labelsDrawn` when needed by `placeChips` / test hooks).
* **Risk:** Very low.

---

## 2. Critiquing `world/` as a Reusable Engine (Bigger Maps & Dungeons)

**What works well:** The strict `WorldData` boundary and the unit test enforcing that only `world/engine.ts` imports Three.js are excellent—they prevent Three.js details from leaking into game logic. `Batch` growth, ranged uploads, `packAtlas` shelf packing, and `Engine.held()` are all clean, solid foundations.

**Where the next world (a bigger map, a new building, or a dungeon) will hit a wall:**

1. **No dynamic-atlas / sprite-sheet path for game-owned art (`Engine.figure`, `Engine.label`, `Engine.own`)**
   * **The wall:** Static world art gets 1-draw-call `DataArrayTexture` batching automatically, but *every* dynamic canvas (`img`) passed to `figure()` or `label()` spawns its own `Texture`, `ShaderMaterial`, and `Batch`. If a dungeon adds 15 enemy types, projectiles, or spell effects as canvases, draw calls and shader programs will explode—violating "efficient by default."
   * **Fix:** Give `Engine` a first-class dynamic atlas (or encourage game-owned sprites to pass a shared sheet + `u0, v0, u1, v1` instead of 1 canvas per frame).

2. **Stencil ground pipeline (`STANDS` → `GROUND` with `depthTest: false` → `ON_GROUND`) + hardcoded `GRID = 30` + solid-color-only ground**
   * **The wall:** Any dungeon with stairs, pits, bridges, or multi-level floors breaks because `GROUND` ignores the depth buffer and assumes `z = 0`. A larger outdoor map that zooms out past `fogFar = 30` will run off the edge of the `GRID = 30` mesh. Dungeons will also want textured floor tiles, not just solid checkerboard colors.
   * **Fix:** Replace the stencil trick with normal depth-tested ground (`depthTest: true, depthWrite: true`), size the ground grid from `fogFar` (or chunk it), and allow optional tile-texture lookup in `GROUND_FS`.

3. **Closed exterior-only `Block`s (`FrontSide`) + whole-block `NEAR_SIDE` culling**
   * **The wall:** `Block` assumes you are always *outside* looking in. In a dungeon room, the camera is *inside*: outward-facing `FrontSide` walls vanish, and `NEAR_SIDE` hides an entire room block instead of just the near wall or ceiling.
   * **Fix:** Add an `interior` / `twoSided` or wall-segment primitive to `WorldData`, and allow per-wall cutaway (e.g. only hiding walls facing away from the camera on the near side) rather than only whole-block culling.

4. **Static-only, single-floor, main-thread `bakePools()` lighting**
   * **The wall:** `bakePools()` is `O(W × H)` on the main thread and static. A 4× bigger map takes 16× longer to bake and 16× more VRAM; and a dungeon needs **dynamic lights** (a player's torch, spells, braziers turning on/off).
   * **Fix:** Keep `bakePools()` for static outdoor lamps, but add a small uniform array of dynamic point lights (e.g. 4–8 nearest active lights passed in `draw()`) evaluated in `LIT` alongside `uPools`.

5. **Picking & occlusion live in `town/engine3d.ts` instead of `world/`**
   * **The wall:** `boxUnder`, `boxOn`, `boxesAt`, and `hidden` are all wired to `TownWorld` / `BoxInst`. Building a new map or dungeon means re-implementing spatial indexing, column-outline picking, and line-of-sight occlusion from scratch.
   * **Fix:** Move a generic `WorldIndex` into `world/` (built once from `WorldData.blocks` and `WorldData.sprites`) exposing `pickBlock(x, y)` and `occluded(x, y, z)`.

6. **Monolithic `new Engine(...)` constructor ties WebGL context lifetime to one world**
   * **The wall:** Moving from the town into a shop, room, or dungeon currently means either keeping two WebGL contexts alive or tearing down and recreating the entire WebGL context (risking iOS context limits and re-compiling every shader).
   * **Fix:** Separate `Engine` (owns the `WebGLRenderer`, shaders, and dynamic batches) from `Engine.setWorld(world, pages)` (swaps static chunk meshes, atlas, and lightmap cleanly without losing the WebGL context).

---

## 3. Priority Order for Your "Known, Not Yet Done" List

If you're deciding what to tackle first before or right after launch:
1. **Fix off-screen `updateRanges` leak (#1 above)** — real memory leak & stutter bug; do before launch.
2. **Shared label atlas + `soft` pass filtering (#2 above)** — biggest immediate frame-time win on real GPUs (cuts ~15–25 draw calls).
3. **Retire the old renderer after Eric's 2-week test** — eliminates double page decoding, double memory, and the `Town.tsx` dual-renderer bridge.
4. **Sliced geometry/lightmap load (#5 above)** — fixes the 1.4 s load-screen freeze on phones.
5. **Picking in `world/`, depth-tested ground, `setWorld()`, dynamic point lights** — do these right before building the next map or dungeon.

---

## 4. Fixes That Change Pixels on Screen (For Eric to Decide)

1. **Fade ground shadows with fog (`world/engine.ts` — `FLAT_FS`)**
   * **What's happening now:** `FLAT_FS` does not fade shadows with `vDist` / `uFogSet`. A figure near the fog rim fades smoothly into the sky, while its shadow stays full dark on the ground until it hits the ground's hard cutoff.
   * **Pixel-changing fix:** Multiply shadow alpha in `FLAT_FS` by `(1.0 - smoothstep(uFogSet.x, uFogSet.y, vDist))`.
   * **Visual trade-off:** Shadows near the horizon melt away with their figures instead of lingering dark on the hazy ground.
   * **Risk:** Very low.