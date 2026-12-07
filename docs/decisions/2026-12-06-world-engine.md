# The world engine: Chess Town on Three.js (Dec 6, 2026)

## The call

The town is drawn by a real 3D engine, Three.js, built as a general **world engine** (`packages/app/src/world/`); the town is its
first world. It shipped behind `/town?engine=3d` on Dec 6.

**Everyone's since Dec 7** (Eric, after trying it: "go keep all five"). `/town` draws with the engine, with all five looks on
(`feel.ts look3d`). `?engine=old` draws the old renderer until **Dec 14**, when its code goes.

**When it can't start (our call):** the town's rule since Nov 13 (`gl-fail.ts`). No WebGL 2 shows "Chess Town can't run on this
device."; the engine failing to start, or its context lost and not back, reloads the town once, then shows "The town didn't load.
Please retry." Never the old renderer: that would bring back the lag and old code. The engine
draws on the town's own canvas, so these rules, its taps and door zooms apply unchanged.

## Why (Eric, Dec 6 and 7)

- "i honestly care most about this town not being laggy any more its a joke"; "good code will fix the issue."
- "The key is we can build on what we're building here, the future may be full size maps, dungeons."

The old renderer had no depth buffer and worked every wall out on the CPU each frame. A depth buffer and geometry built once remove
that cause. How it works, the look pass and every measurement: `docs/areas/town-square.md`, "The world engine".
