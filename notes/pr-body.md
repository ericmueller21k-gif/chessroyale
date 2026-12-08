Title: The world engine, neon's second audit fixed: nothing piles up off the screen, shared pages for the game's pictures, the load in steps

## What changed
- **Nothing piles up off the screen** (#1): a static mesh is written only while drawn (`Anims`, `OwnSet`; the park's tables write nothing while past the fog); no buffer waits on more than 8 parts.
- **The game's own pictures share pages** (#2, section 2 #1): tags, names, bubbles, "zzz", dressed pawns, items, rides, sun, moon, clouds on 2048-texel pages: a draw a page and kind, not a picture. New ones are made and put on the GPU **between frames** (`Town3D.between`, the after-frame slice), as the old picture service did; a frame makes and uploads none. The soft pass draws only sprites with see-through pixels.
- **Close3D lets go** (#3); **nothing past the fog** is posed or drawn (#4); **shadows fade with the fog** (section 4, Eric: yes).
- **The load in steps under the card** (#5): each page's upload, the see-through check, meshes, light bake (buffers taken in turn), GPU meshes; then every shader compiled and used once, a program a step (`Engine.warmUp`), and one frame drawn there. 16-bit indices made once. **No search a frame** (#6).
- **Picking and occlusion in `world/`** (`WorldIndex`, section 2 #5); the town uses it. #2, #3, #4, #6 of section 2 written in the town page, "Before the first room or dungeon".
- **Found:** the old renderer's decoded baked files (about 150 MB) were held for every visit under the engine; let go once the engine has its pages. `forgetTags` read a sized tag's key (`tag|bot|Name|10`, computers at 1x) as the name "Name|10" and let every sized tag go each time; fixed.
- Decision: `2026-12-08-world-engine-audit-2.md`; town page "Neon's second audit, fixed"; LESSONS.

## Player-visible
Shadows near the horizon fade with their figures. A newcomer's tag or outfit shows a frame or two after they appear (plain pawn meanwhile). The loading card no longer freezes.

## Measured (render pass, night, 3 runs, medians; before f21d4687)
| | our frame ms | draws (walk's end / 25 guests) | longest load task under the card |
| --- | --- | --- | --- |
| phone 4x before / after | 6.52 / 5.98 | 56 / 52; 62 / 50 | 1.39-1.44 s / 0.25-0.27 s |
| computer 2x before / after | 3.15 / 2.69 | 59 / 52 | 0.98-1.06 s / 0.16-0.21 s |
Triangles 12.9k / 12.8k. Draws fell less than neon's 15-25 at the walk's end: 37 of 52 are static chunks (every sprite chunk has a see-through sprite, so the soft pass stays); in a crowd, 12 fewer.

## Checks changed (old -> new)
- `@perf` town specs, now green, phone and computer (they read the old renderer, null under the engine): :642 x2 `{baked, open}` + `lateReads: 0`; :707 `__townPictureSum` -> the engine's (its bake's pictures, its atlas read back); busy :754/:765 old atlas/service/uploads -> `__town3d().own` (copies in a frame: at most 4, measured 0; repacks 0; none unplaced; looks put up on the second walk 0), and **the frame budget: 1.25x empty -> max(1.25x, empty + 3 ms)** (the engine's empty frame is half the old one's; busy 6.9 vs 6.8, wearing 7.8 vs 5.3 first walk, 5.3 second): director's call; doubled :1034 districts/grid/far copies -> blocks ~2x, atlas layers <= 2x + 1, copies a frame <= 4 (frame and load bounds unchanged).
- Added: `world-engine.test` "nothing piles up off the screen", "share pages", "found by where they stand"; `town-table-games` off-screen writes; e2e `town-street-render` "piles up nothing off the screen" (fails with the old behavior: 84 parts). Leak e2e still level.
- `scripts/town-render-pass.mjs load=1`: the load's longest tasks, under the card apart from the app's start.

Stills: `notes/assets/world-engine-audit-2/` (`night.png` every key size; `phone-night.png`, `computer-night.png`). Lane: full (`full-e2e`). Unit 3,545 pass; typecheck clean.
