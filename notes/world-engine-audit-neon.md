# HunChess 3D World Engine Audit (`fdc49dc0`)

All findings below are from static code review of commit `fdc49dc0` (no physical GPU runs were performed), cross-referenced against the headless benchmark numbers in the request. Overall the core architecture—depth buffer, static chunked block meshes, single texture array, baked ground lightmap—is sound, and on a real GPU the `pools` texture read will cost much less than SwiftShader's software numbers suggest; the biggest real-GPU risks are unculled night overdraw, per-quad buffer uploads, unbounded session memory leaks, and four gameplay/rendering bugs that should be fixed before going live.

---

## 1. Picture & Gameplay Bugs (Fix Before Launch)

1. **Tapping buildings above the horizon always misses, and hidden figures behind buildings intercept taps**
   * **Where:** `packages/app/src/town/engine3d.ts` — `Town3D.boxUnder`, `Town3D.pick`, `Town3D.hidden`
   * **What's wrong:**
     * In `boxUnder(x, y)`, `k` starts at `0`. When `(x, y)` is above the horizon (e.g. the roof or upper wall of a home, shop, or the Colosseum), `this.engine.ground(x, y + 0 * 0, g)` returns `false`, `continue` runs with `k` still `0`, and every subsequent `z += 0.25` step tests the exact same sky pixel `y + z * 0 = y` and fails. `boxUnder` always returns `null` above the horizon—breaking both upper-building taps and `hidden()` (so bot name tags and boss bubbles behind tall buildings float over the walls whenever the head projects above the horizon).
     * In `pick(x, y)`, `b = this.boxUnder(x, y)` is computed (setting `this.underAt`), but the very next check does `if (hit) return hit;` without comparing the figure's depth `near` against `this.underAt`. Because `drawn` stays `on = true` even when a figure is occluded by the 3D depth buffer, tapping a building selects an invisible bot or boss standing behind it.
   * **Cost:** Broken taps on tall buildings/shops/Colosseum and taps going through buildings (read from code).
   * **Fix:**
     * In `pick()`, gate the figure hit on building depth: `if (hit && (!b || near < this.underAt + 0.35)) return hit;` (small tolerance keeps a boss standing flush in front of its home tappable).
     * Replace `boxUnder`'s `z`/`k` fixed-point loop with a downward screen march from `sy = Math.max(y, (this.engine.skyline ?? 0) + 1)` to `this.H` (stepping e.g. 6 px): at each `sy`, project `ground(x, sy, g)` to get exact `q.k` and `q.depth`, compute `z = (sy - y) / q.k` directly (breaking once `z > this.boxTop`), and test `boxesAt`. Works identically above and below the horizon.
   * **Risk:** Low. Strictly fixes missed taps and click-throughs; test with taps on high roofs, boss fronts, and bots behind houses.

2. **Sprite depth bias (`uNear + aColor.g * 0.5`) pops figures through walls/closer characters and hard-clips close sprites**
   * **Where:** `packages/app/src/world/engine.ts` — `PLACE` (`toClip`), `SPRITE_VS`, `Engine.figure`
   * **What's wrong:**
     * `Engine.figure()` writes `Math.min(1, ++this.figures / 255)` into `aColor.g`, and `SPRITE_VS` passes `uNear + aColor.g * 0.5` to `toClip()` (`0.3` to `0.8` whole squares toward the camera!). With 40–100 figures, bots later in `town.people` get `0.1`–`0.3` squares more depth bias than earlier figures, causing farther bots to draw in front of closer players/bosses and up to `0.8` squares in front of solid building walls.
     * `toClip()` replaces `c.z` with `b.z * c.w / b.w` for `mv.z + nearer` without clamping against the near plane (`near = 0.5`). Whenever a sprite or figure's depth is `< near + nearer` (`0.8` to `1.3` squares from the camera), `mv.z + nearer > -near`, pushing `z_ndc < -1` (or flipping `b.w`'s sign if `mv.z + nearer >= 0`) and hard-clipping the sprite completely out of view.
   * **Cost:** Z-popping through walls/figures and disappearing near-camera sprites (read from code).
   * **Fix:**
     * Shrink the tie-breaker from `aColor.g * 0.5` to `aColor.g * 0.02` (plenty for a 24-bit depth buffer to order two figures on the exact same spot without overriding real depth).
     * Clamp `toClip()` so it never pushes past the near plane: `c.z = b.w > 0.0 ? max(b.z * c.w / b.w, -c.w) : -c.w;`.
   * **Risk:** Low. Changing `0.5` -> `0.02` only alters pixels where figures were previously depth-popping incorrectly.

3. **`Batch.CAP = 96` silently drops shadows, marks, and figures in crowded scenes**
   * **Where:** `packages/app/src/world/engine.ts` — `Batch` (`CAP = 96`, `add`, `addShadow`, `addFlat`); `packages/app/src/town/engine3d.ts` — `Town3D.draw` (`shade`)
   * **What's wrong:** Every visible boss, sidekick, rider, and pawn calls `e.shadow()` **twice** (soft shadow + contact shadow), and `flats` also holds waiting-table rings, the target ring, and the pressed square. At ~42–45 figures (e.g. `?crowd=50` or a busy live town), `flats.n` hits `96` and silently drops all remaining shadows. `atlasFigures` hits the same silent cap at 96 bosses/sidekicks.
   * **Cost:** Missing shadows and vanishing figures under crowd load (read from code).
   * **Fix:** Replace the fixed `CAP = 96` with dynamic growth in `Batch` (e.g. start small, like `16` for `own`/label batches and `128` for `flats`/`atlasFigures`, and double capacity + reallocate buffers on overflow).
   * **Risk:** Very low; also saves RAM on 1-quad batches.

4. **No WebGL2 fallback and `ImageBitmap` leak on a failing start**
   * **Where:** `packages/app/src/town/Town.tsx` (`startTown` lines 1894, 2198, 3696–3712); `packages/app/src/town/engine3d.ts` (`startTown3D`)
   * **What's wrong:** Three.js `0.170.0` requires WebGL2 and throws in `new THREE.WebGLRenderer(...)` if WebGL2 is unavailable, disabled, or blocked. `startTown3D()` has no `try/catch` around `new mod.Engine(...)`, so:
     * All decoded `ImageBitmap`s in `pages` leak (never `.close()`d) if `Engine` throws.
     * `Town.tsx` already cleared `districts = null` (line 3700) before calling `startTown3D`, and when it throws into `loadTown`'s `catch`, the player fails to enter town instead of falling back to the Canvas 2D `painter` already mounted on `cv`.
   * **Cost:** Hard lockout on devices/browsers without WebGL2 and leaked decoded bitmaps on retry (read from code).
   * **Fix:**
     * Check WebGL2 availability before downloading Three.js/pages (or catch inside `startTown3D`, calling `letGo(pages)` in a `finally`/`catch` path).
     * If WebGL2 init fails and the old 2D renderer is still present during rollout, fall back cleanly to `r` (keeping `districts` intact until `startTown3D` succeeds); if the old renderer is being retired, show a clear WebGL2-required message with a home button rather than a generic failed load.
   * **Risk:** Low.

---

## 2. Leaks & Lifetimes

5. **Unbounded session memory leaks in `Engine.forget()`, `disposables`, and un-pruned bots/riders/labels**
   * **Where:** `packages/app/src/world/engine.ts` — `textureOf`, `label`, `figure`, `forget`; `packages/app/src/town/engine3d.ts` — `Town3D` (`labelArt`, `draw`, `warmRider`)
   * **What's wrong:**
     * `forget(img)` disposes `b.geo` and `t`, **but never disposes `b.mesh.material`**. Every speech-bubble eviction (`bubbles.length > 6`) and every DPR change leaks `ShaderMaterial`s.
     * `textureOf()`, `label()`, and `figure()` push every `Texture`, `BufferGeometry`, and `ShaderMaterial` into `this.disposables`, and `forget()` never removes them. `this.disposables` therefore holds strong references to every evicted `HTMLCanvasElement` (via `Texture.image`) for the whole session, defeating both the `WeakMap` and the 6-bubble cap.
     * `Town3D` never calls `engine.forget()` when bots/players depart or when outfits/rides change. Every bot name tag stays in `labelArt` + `Engine.labels` forever, and every rider creates **one separate `Batch`, `ShaderMaterial`, and `Texture` per animation frame** (often 15–30 per rider) in `Engine.batches` and `this.scene`, which are iterated every frame forever.
   * **Cost:** Steady CPU, JS heap, and GPU VRAM growth over long town sessions, especially in multiplayer or on iOS Safari where WebGL memory limits crash the tab (read from code).
   * **Fix:**
     * Replace `this.disposables: array` with a `Set<{ dispose(): void }>` and have `forget()` dispose `(b.mesh.material as THREE.Material)` and delete `t`, `b.geo`, and `b.mesh.material` from the set.
     * Track active `own` textures (`botArt`, `youArt`, riders, name tags) and call `engine.forget()` when a person/outfit/rider leaves (or use a small LRU for name tags/riders). Better yet, pack labels into one shared canvas atlas (see #8).
   * **Risk:** Low; verify no texture is still referenced in the current frame before `forget()`.

6. **Hidden full-DPR 2D canvas wastes ~12–20 MB RAM, and `dispose()` / `webglcontextrestored` have race & context-slot gaps**
   * **Where:** `packages/app/src/town/Town.tsx` (lines 2169, 2309, 4118); `packages/app/src/town/town.css` (line 196); `packages/app/src/world/engine.ts` (`constructor`, `dispose`); `packages/app/src/town/engine3d.ts` (`startTown3D`)
   * **What's wrong:**
     * `cv` has `opacity: 0` in 3D mode, yet `Town.tsx:2309` still calls `r.resize(W, H, DPR)`, keeping a full `W * DPR × H * DPR` 2D canvas backing store (~20 MB on a `1360×948` DPR-2 laptop, ~12 MB on iPhone) allocated purely to receive pointer events.
     * `Engine` adds a `webglcontextrestored` listener on `canvas` that is never removed in `dispose()`, and `startTown3D`'s async `onRestored` callback (`loadPages().then(...)`) has no `disposed` guard—if the player leaves town mid-restore, `engine.refill()` runs on a disposed engine.
     * `Engine.dispose()` does not release the browser WebGL context slot; repeatedly entering and leaving town can hit Safari/iOS's 8–16 WebGL context cap before GC collects old canvases.
     * While a context is lost, `Town.tsx` keeps calling `eng.draw()` (its `contextBack` handler only watches the unused 2D `painter`).
   * **Cost:** ~12–20 MB wasted RAM while in town, potential crash on leave-during-restore, and WebGL context exhaustion across long multi-game sessions on iOS (read from code).
   * **Fix:**
     * When `eng` is active, set `cv.width = cv.height = 1` (keeping `cv.style.width/height` for taps) and have `?report` read `eng.canvas.width/height`.
     * Store the `webglcontextrestored` handler + a `webglcontextlost` flag on `Engine` (skip `draw()` while lost), remove listeners and set `disposed = true` in `dispose()`, check `disposed` before `refill()` (closing `again` if disposed), and call `this.renderer.forceContextLoss()` at the very end of `dispose()` after listeners are removed.
   * **Risk:** Low.

---

## 3. Smoothness on Real Devices (Laptop on Battery & iPhone)

7. **Unculled whole-world `halo` / `glow` / `sprite` / `soft` / `standing` meshes (+15,100 night triangles) and zero `discard` in night glow shaders**
   * **Where:** `packages/app/src/world/blocks.ts` (`meshes`); `packages/app/src/world/engine.ts` (`GLOW_VS`, `GLOW_FS`, `HALO_FS`, `SPRITE_FS`, `standing`, `draw`)
   * **What's wrong:**
     * `const whole = kind !== "block"` disables chunk culling for every `sprite`, `soft`, `glow`, `halo`, and `spriteGlow` mesh, and `Engine.draw()` draws any wrap copy where `Math.abs(ex) < halfW + far * wide` (typically 2–3 full copies of the entire town). The audit measurements directly reflect this: turning looks on at night adds **+3 draws** (the 3 wrap copies of `halo`) and **+15,100 triangles** (~7,550 halo quads!) every frame.
     * Neither `GLOW_VS`, `HALO_FS`, nor `GLOW_FS` culls quads past `uFogSet.y` or discards zero-output pixels (`a <= 0.0` in `HALO_FS`'s rounded-rect corners, `t.a < 0.02` in `GLOW_FS`), forcing additive framebuffer read-modify-write blending on dead pixels and off-fog windows. On iPhone TBDR GPUs and battery-throttled integrated GPUs, additive overdraw is the primary night bottleneck.
     * `soft` draws every static sprite in all wrap copies a second time even when most props have zero semi-transparent pixels (`0.02 <= t.a < 0.9`).
     * `standing()` (`decals`, `sprites()`) never culls any of its 3 wrap copies (9 permanent draw calls even far from the park).
     * `SPRITE_FS` samples `texture()` **before** `if (gone()) discard;`.
   * **Cost:** Main driver of the 9–15% night drop (audit table: +15,100 tris, +3 draws; overdraw read from code).
   * **Fix:**
     * In `GLOW_VS`, push quads past `uFogSet.y + 1.0` off-screen (`gl_Position = vec4(2.0, 2.0, 2.0, 1.0)`).
     * In `HALO_FS`, add `if (vDist >= uFogSet.y) discard;` and `if (a <= 0.0) discard;`. In `GLOW_FS`, add `if (vDist >= uFogSet.y || t.a < 0.02) discard;`.
     * In `SPRITE_FS`, move `if (gone()) discard;` above the `texture()` lookup.
     * Chunk `glow`, `halo`, `sprite`, and `spriteGlow` (e.g. at `world.chunk * 2` so draw calls stay low while culling ~75% of out-of-view geometry), and register `standing()` meshes in `this.chunks` (or frustum-cull wrap copies).
     * Only emit props that actually contain semi-transparent pixels into the `soft` mesh (can be flagged once from the decoded pages or prop kind).
   * **Risk:** Low; zero pixel change.

8. **`Batch.end()` uploads full 96-quad buffers for every 1-quad label/pawn, plus 1 draw call per label/pawn and full-mesh anim/table uploads**
   * **Where:** `packages/app/src/world/engine.ts` (`Batch.end`, `label`, `figure`, `sprites`, `draw` anims loop); `packages/app/src/town/engine3d.ts` (`paintTag`, `paintName`, `paintBubble`); `packages/app/src/town/tables3d.ts` (`Tables.pieces`)
   * **What's wrong:**
     * Every visible name tag, home name, speech bubble, tail, dressed pawn, and ride frame has its own `HTMLCanvasElement` -> its own `Batch` -> **its own draw call** (easily 15–30 extra draw calls in a populated town).
     * `Batch.end()` sets `needsUpdate = true` on all 5 attributes without an update range, re-uploading the **entire 96-quad buffer (~14 KB)** every frame even when `this.n === 1` (~250–400 KB/frame wasted upload bandwidth + a 5-element string array allocation per batch per frame).
     * Every animated static sprite tick (`engine.ts` `anims` loop) and every table piece slide / 1 Hz clock tick (`engine.ts` `sprites().put`) re-uploads the **entire** mesh's UV/position/corner buffers, and `Tables.pieces()` rewrites all 32 pieces every frame during a 350 ms slide even though only 1–2 pieces move.
   * **Cost:** High CPU-to-GPU upload traffic and extra draw calls/state switches on mobile and battery laptops (read from code).
   * **Fix:**
     * In `Batch.end()`, use Three.js's partial upload API (`attr.clearUpdateRanges(); attr.addUpdateRange(0, this.n * 4 * attr.itemSize);`) and cache the 5 attribute references on `Batch` instead of looking them up by string array every frame. Apply the same `addUpdateRange` in `anims` and `sprites().put`.
     * Pack all labels (tags, home names, bubbles, tail) into **one shared dynamic 2D canvas shelf-atlas** -> collapses 10–20 label draw calls, `Batch`es, and `ShaderMaterial`s into **1 draw call** (and eliminates label material leaks).
     * In `Tables`, only `put()` the 1–2 pieces touched by the active move instead of all 32.
   * **Risk:** Low for `addUpdateRange` and `Tables`; medium-low for the shared label atlas (needs a simple shelf reset when full or on DPR change).

9. **`powerPreference: "high-performance"` forces discrete laptop GPUs awake on battery**
   * **Where:** `packages/app/src/world/engine.ts` (`Engine` constructor)
   * **What's wrong:** `new THREE.WebGLRenderer({ ..., powerPreference: "high-performance" })` tells dual-GPU laptops (Windows/Mac) to wake the discrete GPU even on battery, which increases power draw and can trigger aggressive battery power-throttling.
   * **Cost:** Battery drain and thermal/power throttling on dual-GPU laptops; no effect on iPhones (read from code).
   * **Fix:** Remove `powerPreference: "high-performance"` (use browser `"default"`).
   * **Risk:** Very low; the scene is ~30k triangles with nearest-neighbor sampling and runs easily on integrated GPUs.

10. **Per-frame CPU churn & GC allocations in `Town3D.labels()`, `Town3D.aim()`, and `Engine.easeLight()`**
    * **Where:** `packages/app/src/town/engine3d.ts` (`labels`, `hidden`, `aim`, `placeChips`); `packages/app/src/world/engine.ts` (`setLight`, `easeLight`)
    * **What's wrong:**
      * `Town3D.labels()` calls `this.hidden()` -> `this.boxUnder()` for **every visible non-player person every frame**, running up to 25 × 2 × 16 curved-ground solver iterations per bot per frame, plus allocating `{ text, kind, x, y, alpha }`, template keys, and closures every frame.
      * `Town3D.aim()` calls `this.light()` -> `engine.setLight()` whenever `v.rim !== rim`—meaning **every single frame during a zoom glide**, allocating 6 `THREE.Vector3`s + arrays and re-arming `this.easing = true` even though only `uFogSet` changed.
      * `Engine.easeLight()` calls `u.uTint.value.clone().sub(to.tint).lengthSq()` every frame while easing (allocating a `Vector4` per frame), and omits `uSunLit`, `uSunShade`, and `uFogSet.w` (haze) from its convergence check.
    * **Cost:** Unnecessary main-thread CPU time and GC pauses on CPU-throttled laptops and phones (read from code).
    * **Fix:**
      * Replace `hidden()`'s `boxUnder()` call with a 2D grid-DDA / segment check from `(lens.pos[0], lens.pos[1])` to `(d.wx, d.wy)` through `boxesAt` (checking `boxTops[bi]` against the ray height at each crossed square): ~10x–50x faster and works above the horizon.
      * Add an `engine.setFog(near, far, wide)` method so `Town3D.aim()` updates `uFogSet` on zoom without calling `setLight()`.
      * In `easeLight()`, replace `clone().sub(...).lengthSq()` with `u.uTint.value.distanceToSquared(to.tint)`, reuse scratch vectors in `setLight()`, and include `uSunLit`/`uSunShade`/`haze` in the convergence test.
    * **Risk:** Very low.

11. **Dependent `uPools` texture read and redundant ground ALU in `LIT`**
    * **Where:** `packages/app/src/world/engine.ts` (`PLACE`, `LIT`)
    * **What's wrong:** `(vWorld.xy + 0.5) * uPoolSet.xy` is computed in the fragment shader, making `texture2D(uPools, ...)` a dependent texture read (which disables texture prefetching on Apple/iPhone TBDR GPUs), and `GROUND_FS` still evaluates `vWorld.z < uPoolUp.y` and `smoothstep(uPoolUp.x, uPoolUp.y, vWorld.z)` per pixel even though ground `z` is always `0` (`smoothstep` is always `0`).
    * **Cost:** Extra per-pixel latency/ALU at night across all ground and lower-wall pixels on iPhone and battery laptops (read from code).
    * **Fix:** Compute `vPoolUv = (p.xy + 0.5) * uPoolSet.xy` in the vertex shader (`toView`) and pass `vec3(vPoolUv, p.z)` instead of `vWorld`; under `#ifdef GROUND`, omit the `vWorld.z` branch and `smoothstep`.
    * **Risk:** Very low; bit-identical output.

12. **`packAtlas()` vertical-only stacking wastes GPU VRAM, and `Town.tsx` runs redundant startup work**
    * **Where:** `packages/app/src/world/blocks.ts` (`packAtlas`); `packages/app/src/town/Town.tsx` (lines 3693–3702)
    * **What's wrong:**
      * `packAtlas()` sets `W = max(page.w)` and stacks pages only along `y` without packing narrower pages side-by-side in `x`, wasting GPU texture memory on every layer with narrower pages, and never checks `gl.MAX_TEXTURE_SIZE` or `gl.MAX_ARRAY_TEXTURE_LAYERS`.
      * `Town.tsx:3693` still runs `r.svc.pump(...)` to completion before calling `startTown3D`, and `Town.tsx:3701` doesn't pass `onShare` to `startTown3D`, so the player pays for old-renderer startup work and sees a stalled progress bar during Three.js import + page decode + `bakePools()`.
    * **Cost:** Higher VRAM usage on iPhone and slower perceived town load (read from code).
    * **Fix:** Add simple 2D shelf packing (`x` and `y`) to `packAtlas()`, wire `onShare` into the loading bar, and limit `r.svc.pump` in 3D mode to only what `Town3D` still reads (pawns/chips).
    * **Risk:** Low.

---

## 4. Simplicity & Minor Edge Cases

* **Collapse the dual-renderer bridge once 3D ships (`town/Town.tsx`):** Right now `(eng ?? r)` appears across ~12 call sites, `pressSquare`/`releaseSquare`/`setSky` mirror into both renderers, and `hookAt` (lines 3214–3225) still routes `"shop"`, `"player"`, `"bot"`, `"table"`, etc. to `r.tapPoint()` instead of `eng` (breaking those test hooks in 3D mode). Once 3D replaces the old renderer, deleting `Renderer` and binding pointer events directly to `eng.canvas` removes an entire class of drift bugs.
* **`turn.ts` tiny edge guards (diff lines 18, 55):** `glideAt()` doesn't clamp `t <= 0` (`v * ms * t * (1 - t)^2` produces a bump if `now < t0`), and `Turn.aim()` returns early on `target === this.to` before clearing `this.given`, which could inject stale velocity from an earlier `set(h, v)` into a later unrelated turn. Fix both in 2 lines.
* **Module-global `hedgeArt` (`town/world-town.ts`, `boxBlock`):** `boxBlock` is exported but relies on module-global `let hedgeArt` set by `townWorld()`. Pass `art` into `boxBlock` directly so it stays pure.
* **100-minute table clock truncation (`town/tables3d.ts` `showClock`, `CLOCK_SLOTS = 5`):** `clockText` outputs `"100:00"` (6 chars) past 99:59, which truncates to `"100:0"` and mis-centers because width sums all 6 chars. Cap at `"99:59"` or bump `CLOCK_SLOTS = 6`.

---

## 5. Building on It (Bigger Maps & Dungeons Later)

* **Stencil pipeline (`STANDS` -> `GROUND` with `depthTest: false` -> `ON_GROUND`) assumes a single outdoor `z = 0` plane:** Bridges, elevated walkways, pits, stairs, and multi-level dungeons will fail because `GROUND` ignores depth and `addShadow`/`toGround` hardcode `z = 0`. Switching ground to normal depth-tested geometry (`depthTest: true`, `depthWrite: true`) with a tiny polygon offset for shadows/marks unlocks arbitrary elevation and removes the stencil dependency altogether.
* **Outward-only `Block`s (`FrontSide`, no interior walls/floors) don't model dungeon interiors:** Standing inside a room requires inward-facing walls (or wall-segment primitives rather than only closed exterior footprints) and per-wall/roof cutaway rather than culling a whole room block via `NEAR_SIDE`.
* **Hardcoded `GRID = 30` and solid-color-only `GROUND_FS`:** If a bigger map zooms out past `fogFar = 30`, the ground mesh stops short of the fog rim; and dungeons will want textured floor tiles (e.g. a tile-ID lookup into the `DataArrayTexture` in `GROUND_FS`) rather than solid checkerboard colors.
* **Main-thread `bakePools()` won't scale to large maps or dynamic dungeon lights:** `bakePools()` is `O(W * H)` on the main thread with ~7 MB of temporary buffers for a town-sized grid, and can only represent static 2D single-floor lights. Larger maps/dungeons will want either build-time baked lightmaps, tiled/chunked lightmaps, or a small dynamic point-light array (e.g. 4–8 closest lights in a uniform) for player torches and spells.
* **Whole-world meshes & `Uint16Array` caps:** `whole = true` for sprites/glows/halos won't scale to 5x–10x larger maps (fix in #7), and `decals()` / `sprites()` hardcode `Uint16Array` indices (capping at 16,383 quads).
* **Picking lives in `town/engine3d.ts` instead of `world/`:** Moving generic block/box picking and ray-occlusion into `world/` (operating on `WorldData.blocks`) keeps future maps and dungeons from re-implementing `boxesAt`/`boxUnder`.

---

## 6. Fixes That Change Pixels on Screen (For Eric to Decide)

These fixes alter pixels (even subtly) and are separated here for sign-off:

1. **Smooth figures (`batches`, `ORDER.smooth = 8`) writing depth on soft edges (`world/engine.ts` — `Engine.figure`, `SPRITE_FS`)**
   * **What's happening now:** `batches` (`transparent: true`) leaves Three.js's `depthWrite` at its default `true`. When two plain pawns share the same `this.pawn(side, tint)` texture (or two riders share an animation frame), they sit in one unsorted `Batch`: if the nearer pawn is earlier in `town.people`, its anti-aliased edge (`t.a >= 0.02`) writes depth and cuts a soft-edge halo out of the farther pawn behind it. Also `t.rgb / t.a` in `SPRITE_FS` isn't clamped to `[0, 1]`, which can slightly distort low-alpha fringe pixels in night light pools.
   * **Pixel-changing fix:** Move `halo` / `glow` / `spriteGlow` to render *before* `smooth` (they are static building/lamp lights, so pawns in front won't have glows bleed through them, and walls in front already wrote depth), set `depthWrite: false` on `batches`, sort quads back-to-front inside shared `batches` when `n > 1`, and clamp `clamp(t.rgb / t.a, 0.0, 1.0)`.
   * **Visual trade-off:** Fixes pawn-on-pawn edge cutouts and glow-fringe occlusion; tiny trade-off is that falling snow flakes slightly behind a pawn will draw over the pawn instead of behind it.
   * **Risk:** Low.

2. **Cap `DPR` to `2` (or `1.5` on large screens) for the 3D canvas (`town/engine3d.ts` — `Town3D.resize`)**
   * **What's happening now:** Full device DPR renders ~5.2M pixels on a DPR-2 laptop and ~3M+ pixels on DPR-3 iPhones every frame, multiplying fragment work for pixel art (`NearestFilter`) by 4x–9x.
   * **Pixel-changing fix:** Cap 3D canvas DPR at `Math.min(DPR, 2)` (saves >55% fragment work on DPR-3 iPhones with almost imperceptible difference on pixel art; optionally `1.5` on large viewports if battery testing still shows GPU bottlenecking).
   * **Visual trade-off:** Slightly softer anti-aliased labels/pawns on DPR-3 phones (pixel art stays crisp).
   * **Risk:** Very low (needs `Town3D` to pass the same capped DPR into `engine.resize` and label rendering).

3. **Street-lamp flames (`spriteGlow`) currently never flicker (`world/blocks.ts` — `spriteQuad`, `world/engine.ts` — `mats.spriteGlow`)**
   * **What's happening now:** `feel.ts` describes `look3d.glow` as flickering candles, lanterns, and torches, and `GLOW_VS` implements flicker—but `spriteGlow` (used by lamps) runs `SPRITE_VS` and writes `aColor.a = 0`, so lamp glows stay completely steady even if marked `flicker: true` in the manifest.
   * **Pixel-changing fix:** Encode `sway(g)` into `spriteGlow`'s `aColor.a` and apply the same `uFlick` multiplier in `SPRITE_VS` (gated by `#ifdef FLICKER`).
   * **Visual trade-off:** Street lamps flicker softly at dusk/night like wall torches/lanterns.
   * **Risk:** Very low.

4. **Tightening `uNear` (`0.3` squares) for sprites and figures (`world/engine.ts` — `u.uNear`)**
   * **What's happening now:** Even after fixing `aColor.g * 0.5 -> 0.02` (#2 above), `uNear = 0.3` still pulls every static sprite and figure 0.3 squares closer to the camera, so a tree or player standing 0.25 squares behind a building corner or fence can poke through it.
   * **Pixel-changing fix:** Test lowering `uNear` to `0.1`–`0.15` squares (enough to clear a wall directly behind a sprite's foot without pulling through nearby corners).
   * **Visual trade-off:** Prevents sprites/figures from clipping through nearby corners, at the slight risk of a wide figure clipping into a wall it stands flush against—worth eyeballing in preview before changing.