Title: The world engine draws everyone's town; `?engine=old` until Dec 14

## What changed
- `/town` draws with the world engine, all five looks on (Eric, Dec 7: "go keep all five"). `?engine=3d` still works; `?engine=old` (anyone's) draws the old town until **Dec 14**. Decision: `docs/decisions/2026-12-06-world-engine.md`; town page: "The world engine".
- The engine draws on the town's own canvas (until now a canvas of its own under it, which the door and board zooms missed). The old renderer's leftovers are on a 2D canvas that's never shown.
- **When it can't start (our call, with the audit's #4):** no WebGL 2: "Chess Town can't run on this device." The engine failing to start loads the town again on the old renderer, once, until Dec 14 (then: one reload, then "The town didn't load. Please retry."); its pictures never leak and the districts stay until it has started. A context lost and not back: the Nov 13 rule; lost and back: the loading card, the pages again.
- **The statue's close-up in 3D** (Eric: "walking up to the statue no longer zooms in"): `town/close3d.ts`, the old one's trigger, timing, framing, finer drawing, faded near figures and line-by-line quote, on the engine's lens. Statues take taps.
- Tap bugs found as every spec moved over: far ground took no tap (`lens.ts toGround` now exact) and a tall far wall took one only at its foot (`boxUnder`). "Building the town…" shows while the engine builds. On a 1x screen a tag is painted at its own size (small white text went dim).
- The specs' hooks answer for the engine (`__townAt`, `__townCam`, `__townTags`, `__townNames`, `__townPaint`, `__townCall`; canvas pixels in canvas pixels).
- **The preview's town** (Eric, preview only): on chessroyale-preview on workers.dev (host start and end, never hunchess.com), 25 more guests, 12 on random rides, your pawn on the grasshopper; `?crowd=`/`?ride=` override. `settings.ts PREVIEW_TOWN`.

## Checks changed (old → new). No guard test edited.
- Eric's guards pass unchanged on the engine: context lost, no WebGL 2, name tags, Alfil's Pyramid, chat, leave, Hidden Boss room, home taps.
- `town-street-render` "/town?engine=3d" (new here) → "/town (Dec 7 …)"; new: "the world engine can't start …". `town` new: "walking up to a statue zooms in …". `town-street` start: sky along the top, whole width → middle half (rows run to the edge since Dec 7).
- On `?engine=old` until Dec 14, each with its reason, as tests of the old renderer's own atlas, districts, picture service or shader: `town-street-load` ×5; `town-street-render` (only what's near, bubble ahead, pixel ratio, loss while loading); `town-fixed` (ramp step).
- Unit: `test-switches` "?engine=" and "the preview's town"; `world-engine` all five looks on. Typecheck and 3,530 app unit tests pass.

## Still red (full suite, run 47968986097)
- Not in 3D yet (the second helper's): the "zzz" (`town-afk` :76), an item's loop frames (`town` :1934), the ride state hook (`town` :1502, :1827), the lamp and doorway glow points (`town` :382, :651). A sky sliver at street level (`town-rows` :101, 0.0095 vs 0.005, phone).
- `zebra-home` :285 (phone, "the bakery comes into view"): green in the two runs before, red on both tries here, 2 of 2 locally. Not placed yet.
- Follow-ups: sun, moon, stars, clouds; droplets; ride trails; snow caps. The old renderer still loads and keeps its own decoded pictures under the engine (and makes the statues' finer drawings): move them when its code goes.

## Frame rate (`@perf`, phone slowed 4x; the town's perf specs are phone-only)
| | Old | Engine |
| --- | --- | --- |
| Tap to first frame (ref. jobs, limit 8) | 4.1 to 4.4 | 4.5 to 4.8 |
| Longest load task | 674 to 685 ms | 1,355 to 1,429 ms (over the 1-job limit: build in slices) |
| Busy, our code a frame: empty / 55 players | 12.2 / 11.4 ms | 7.2 / 9.8 ms |

Stills: `notes/assets/world-engine-default/` `town.png` (every key size, dusk), `night-phone.png`, `night-computer.png`, `statue-closeup-phone.png`, `preview-crowd-phone.png`. Lane: full.
