Title: The world engine draws everyone's town: neon's audit, Eric's lights, no old-town fallback

## What changed
- `/town` draws with the world engine, all five looks on (Eric, Dec 7: "go keep all five"). `?engine=old` stays as our own switch until Eric has played the 3D town about two weeks after launch (not Dec 14). Decisions: `2026-12-06-world-engine.md`, `2026-12-07-world-engine-audit.md`, `2026-12-08-world-engine-lights.md`; town page: "The world engine".
- **A failing start (Eric, Dec 7: "We're not going to support these random ass old phones anyway.")**: never the old town. No WebGL 2: "Chess Town can't run on this device." No context, or lost and not back: one reload, then "The town didn't load. Please retry." Lost and back: the loading card, then the town.
- **The lights (Eric: "a couple windows in a couple of the buildings lit is plenty")**: lamps, lanterns, sconces and flames always shine; 3% of windows (76 on 39 of 188 buildings, two each, on the front, fixed seed); the rest are dark panes with no light, pool or halo. Halos on real lights only: 2,560 a town copy → 23. The bake marks each light piece (flags: 1 flickers, 2 a light of its own).
- **Section 6 (Eric: 1, 3, 4 yes; 2 no)**: smooth figures write no depth, draw after the glows, sort within a shared picture, clamped color; street lamps' flames flicker (both renderers); `uNear` 0.3 → 0.12 (`SPRITE_NEAR`).
- **Efficient by default**: only `world/engine.ts` uses Three.js (unit check); the engine's frame allocates nothing (its last per-frame closure moved out); the town page's "Building on the world engine" (a building, a light, a thing standing, a figure, a room) and a line in LESSONS.
- **neon's audit (merged)**: taps on a building's drawn outline, a figure behind a building isn't tapped through it; batches grow, ranged uploads, sprites and lights chunked at 4x and culled; the engine frees what it made (leak e2e); atlas shelves; no `powerPreference`.
- Earlier on this branch: the statue's close-up in 3D, exact far taps (`toGround`), the specs' hooks on the engine, the preview's busy town.

## Player-visible
At dusk and night: dark windows but for a handful, halos only round real lights, lamp flames flicker, pawns no longer cut each other's soft edges. A device whose WebGL fails sees the retry message instead of the old town.

## Checks changed (old → new). No guard test edited.
- `town-street-render` "the world engine can't start: the town loads again on the old renderer (until Dec 14), once, and plays" → "… the 3D town loads again once (never the old town), then "The town didn't load. Please retry." with Retry; reported" (the old one broke with the audit's dropped `powerPreference`).
- `town-street-render` "/town (Dec 7 …)": lamps > 100 → > 90 and < 600 (never every window).
- `world-engine.test` "each window gets its soft glow" → "a light of its own gets its soft glow …; a window none". Added: "a handful of windows lit …", "a lamp's flame flickers …", "smooth figures sharing a picture are written the farthest first …", "no file of the game but world/engine.ts uses Three.js …". The audit's: "the world engine's taps", "the world engine lets go of what it made".
- `?engine=old` tests: "until Dec 14" → "our own switch for now" (comments only).

## Measured (`scripts/town-render-pass.mjs`, night, looks on; before and after served side by side, 3 runs each in turn, medians)
| | our code ms | mean frame ms | draws | triangles |
| --- | --- | --- | --- | --- |
| phone before / after | 7.84 / 7.89 | 118.8 / 115.3 | 52-53 / 52-53 | 41,625 / 12,557 |
| computer before / after | 4.42 / 4.26 | 95.5 / 83.6 | 54 / 54 | 41,631 / 12,567 |
Our frame's CPU time is the same within its run-to-run spread (±1.5 ms); the GPU's work drops with the triangles (headless WebGL is software, so it barely shows in frame time here).

Stills: `notes/assets/world-engine-lights/` (night, dusk, east at night; phone and computer; before | after) and `night.png` (every key size at night). Tests: app unit 3,538 pass; locally on phone and desktop: `town-street-render` (the failing start, "/town (Dec 7 …)", the context-lost guard) and `problems` (no WebGL 2 guard), all pass. Lane: full (`full-e2e`).
