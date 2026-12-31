The world engine has drawn everyone's town since Dec 7. The renderer before it was still loaded beside it and drew only with `?engine=old`. It is gone: about 13,470 lines out, 700 in. One revert brings it back.

**What players see:** the same town. Its loading card no longer shows four lines for steps it no longer does.
**What changed:** the town's baked pictures are decoded once and handed to the engine. Gone: paint-gl, ground-gl, picture-service, district-load, grid, seen, the Renderer in render.ts, their settings, and the switches `?engine`, `?ground`, `?opaque`, `?msaa`, `?lighthalf`, `?snowcap`, `?townreach`, `?townpages`.

**Proof:** on main, 42 screens with coverage (the town, the tower, five tutorials, the Colosseum, the dungeon, every scene): none of the old drawing ran. The same 42 match on this branch, and so does the town at the 8 key sizes, day and night.
**Tests:** typecheck; 10,467 unit tests; the town's browser specs and 5 town performance tests.

**Changed checks (old → new)**
- town-street-load: loading screen → the resize and the chips' faces, on the engine; doubled town → blocks, files, gaps and the walk, on the engine; baked files → on the engine, without the per-picture GPU check; by district → removed.
- town-street-render: "/town" on the engine only; removed: only what's near, the bubble made ahead, the pixel ratio, the context lost while loading.
- town-fixed, town-chat-box: one test each removed. town-looks: two counters removed. perf: a printed count.
- Unit: town-atlas, -districts, -gl-quads, -grid, -picture-service removed with their code; ten files trimmed.
- No guard in `docs/rules/eric.md` changed.

**Known, on main too:** the graphics context lost while the engine loads can open a town with no buildings.
Decision: `docs/decisions/2026-12-31-old-town-renderer-gone.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
