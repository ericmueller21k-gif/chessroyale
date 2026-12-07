# The world engine: Chess Town on Three.js (Dec 6, 2026)

## The call

The town's drawing layer is replaced by a real 3D engine, Three.js, built as a general **world engine** (`packages/app/src/world/`).
The town is its first world. It ships behind a switch, `/town?engine=3d`; without the switch the old renderer draws as before, until
Eric says otherwise.

## Why (Eric, Dec 6 and 7)

- "i honestly care most about this town not being laggy any more its a joke"; "good code will fix the issue."
- "The key is we can build on what we're building here, the future may be full size maps, dungeons."
- "if things shift a bit it's fine if it's for the best, pixel by pixel doesn't need to be a hard rule."

The old renderer had no depth buffer and worked every wall out on the CPU each frame, which caused the see-through buildings, the
slanted cuts and the lag. A depth buffer and geometry built once remove the cause.

## The look pass (Dec 7)

Eric: "make it look a bit nicer and feel like the animation, the lighting ... that's the point of designing your own engine, is
that you can have total control." Five small things, each its own switch in `feel.ts look3d` (`pools`, `glow`, `skyEase`,
`camEase`, `sunSide`), so he can keep or drop each. By day none changes a pixel.

How it works, Eric's tries, the measurements and the calls made along the way: `docs/areas/town-square.md`, "The world engine".
