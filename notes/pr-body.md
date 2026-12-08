Title: The world engine draws everyone's town; `?engine=old` until Dec 14

## What changed
- `/town` draws with the world engine, all five looks on (Eric, Dec 7: "go keep all five"). `?engine=3d` still works; `?engine=old` (anyone's) draws the old town until **Dec 14**. Decision: `docs/decisions/2026-12-06-world-engine.md`; town page: "The world engine".
- The engine draws on the town's own canvas (until now a canvas of its own under it, which the door and board zooms' transform missed). The old renderer's leftovers are on a 2D canvas that's never shown.
- **When it can't start (our call):** the town's Nov 13 rule, never the old renderer. No WebGL 2: "Chess Town can't run on this device." The engine finding no context, or its context lost and not back: one reload, then "The town didn't load. Please retry." A context lost and back: the loading card, the pages again, then the town.
- Two tap bugs found as every spec moved over: a tap on far ground landed nowhere (`lens.ts toGround` now solves the curved ground exactly), and a tall far wall took a tap only at its foot (`engine3d.ts boxUnder` walks down the screen at each foot's size). The loading card names "Building the town…" while the engine builds. On a 1x screen a name tag is painted at its own size (small white text went dim).
- The specs' hooks answer for the engine: `__townAt`, `__townCam` (figures, you, boxes), `__townTags`, `__townNames`, `__townPaint().snow/backend`, `__townCall`'s spot, and canvas pixels in canvas pixels.

## Checks changed (old → new). No guard test edited.
- Eric's guards, unchanged, pass on the engine: context lost, no WebGL 2, name tags, Alfil's Pyramid, chat, leave, the Hidden Boss's room, home taps.
- `town-street-render` "/town?engine=3d" (new in this branch) → "/town (Dec 7 …)": the default and `&engine=3d` draw with the engine on the town's canvas; `&engine=old` has no engine.
- `town-street` "opens at its default zoom step": the sky along the top, whole width → middle half (the rows run to the screen's edge since Dec 7).
- On `?engine=old` until Dec 14, each with its reason in the spec, because they test the old renderer's own atlas, districts, picture service or shader: `town-street-load` (loading screen, by district, doubled, baked pictures ×2); `town-street-render` (only what's near, bubble made ahead, pixel ratio, loss while loading); `town-fixed` (ramp step in the shader).
- New unit checks: `test-switches` "?engine="; `world-engine` all five looks on. Typecheck and the app's 3,528 unit tests pass.

## Still red on the engine (the full suite on GitHub, run 47959851795): not in 3D yet, not built here
- The "zzz" (`town-afk` :76), the statue close-up (`town` "bronze/marble statue"), an item's loop frames (`town` :1912), the ride state hook (`town` :1480, :1805), the lamp and doorway glow test points (`town` :382, :629), and a sky sliver at street level (`town-rows` :101: 0.0095 against 0.005, phone, Fountain Street west).
- Also follow-ups: sun, moon, stars, clouds; run droplets; ride trails; snow caps on walls. The old renderer still fetches its first districts' files under the engine and keeps them decoded, and the engine fetches them again: load once (with the old code's removal). Its `@perf` checks of the atlas and of decoded files let go fail on the engine for that reason.

## Frame rate (`@perf`, phone slowed 4x, headless; the town's perf specs run on the phone only)
| | Old | Engine |
| --- | --- | --- |
| Tap to first frame (reference jobs, limit 8) | 4.1 to 4.4 | 4.5 to 4.8 |
| Longest task during load | 674 to 685 ms | 1,355 to 1,429 ms |
| Busy town, our code a frame: empty / 55 players | 12.2 / 11.4 ms | 7.2 / 9.8 ms |
| Busy, half wearing items: empty / busy / again | 11.5 / 9.0 / 8.3 ms | 6.0 / 11.1 / 8.0 ms |
The engine's longest load task (building its geometry) is about twice the old one's: 1.2 to 1.3 reference jobs, over that spec's limit of 1 (the spec stopped earlier, on the decoded files). A follow-up: build it in slices under the card.

## Stills
`notes/assets/world-engine-default/town.png` (every key size, dusk), `night-phone.png`, `night-computer.png`.

Lane: full (the director adds `full-e2e`).
