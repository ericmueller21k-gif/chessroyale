# The world engine: Chess Town on Three.js (Dec 6, 2026)

## The call

The town is drawn by a 3D engine, Three.js, built as a general **world engine** (`packages/app/src/world/`), behind
`/town?engine=3d` from Dec 6.

**Everyone's since Dec 7** (Eric, after trying it: "go keep all five"). `/town` draws with the engine, with all five looks on
(`feel.ts look3d`). `?engine=old` draws the old renderer: our own switch, kept until Eric has played the 3D town for about two weeks after
it goes live (not Dec 14; Eric, Dec 7), when its code goes.

**When it can't start (our call, with the outside audit's #4):** no WebGL 2 shows "Chess Town can't run on this device." (the old
town needs it too). The engine failing to start never loads the old town (Eric, Dec 7: "We're not going to support these random ass old
phones anyway."; until then it did, once): the Nov 13 rule (`gl-fail.ts`), one reload, then "The town didn't load. Please retry." A
context lost and not back goes by that rule too. [2026-12-08-world-engine-lights.md](2026-12-08-world-engine-lights.md).

## Why (Eric, Dec 6 and 7)

- "i honestly care most about this town not being laggy any more its a joke"; "good code will fix the issue."
- "The key is we can build on what we're building here, the future may be full size maps, dungeons."

The old renderer had no depth buffer and worked every wall out on the CPU each frame. A depth buffer and geometry built once remove
that cause. How it works, the look pass and every measurement: `docs/areas/town-square.md`, "The world engine".
