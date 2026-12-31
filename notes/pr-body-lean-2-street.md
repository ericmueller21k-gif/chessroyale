The world engine has drawn everyone's town since Dec 7. The renderer before it was still loaded beside it and drew only with `?engine=old`. It is gone: 72 files, +857/-13,577. One revert brings it back.

**What players see:** the same town. Its loading card no longer shows four lines for steps it no longer does.
**What changed:** the town's baked pictures are decoded once and handed to the engine: 39 decoded pictures while it loads instead of 78, 96 MB instead of 191 MB, and 39 fewer file requests a load. Gone: paint-gl, ground-gl, picture-service, district-load, grid, seen, the Renderer in render.ts, their settings, and the switches `?engine`, `?ground`, `?opaque`, `?msaa`, `?lighthalf`, `?snowcap`, `?townreach`, `?townpages`, `?back=2d`.

**Proof:** on main, 42 screens with coverage (the town, the tower, five tutorials, the Colosseum, the dungeon, every scene): none of the old drawing ran. The same 42 match on this branch, and so does the town at the 8 key sizes, day and night.
**Independent review:** 54 pairs of pictures, main against this branch, identical pixel for pixel; every WebGL failure ends as on main; 146 browser tests on main with the removed code marked: what was reached has its twin in the engine. Its one finding, a lost test, is back in.
**Tests:** typecheck; app, server and core unit tests; the town's browser specs. The whole suite runs here.

**Changed checks (old → new)**
- town-street-load: loading screen → the resize and the chips' faces, on the engine; doubled town → blocks, files, gaps and the walk, on the engine; baked files → on the engine, without the per-picture GPU check; by district → removed; new: the decoded pages are let go once on the GPU (it was two checks in perf.spec).
- town-street-render: "/town" on the engine only; removed: only what's near, the bubble made ahead, the context lost while loading; new: a boss's bubble on the street, a line's bubble in a room, the pixel ratio there and back.
- town-fixed, town-chat-box: one test each removed. town-looks: two counters removed. perf: a printed count and the two page checks.
- Unit: town-atlas, -districts, -gl-quads, -grid, -picture-service removed with their code; four checks of `pickSquare` with it; ten files trimmed.
- No guard in `docs/rules/eric.md` changed.

**Known, on main too, fixed in the next PR:** the graphics context lost while the engine loads can open a town with no buildings, and the street's bubble comes a frame after its line.
Decision: `docs/decisions/2026-12-31-old-town-renderer-gone.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
