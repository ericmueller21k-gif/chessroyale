Title: The world engine draws everyone's town: the old town's last pieces in 3D, its red specs green, no old-town fallback

## What changed
- `/town` draws with the world engine, all five looks on; `?engine=old` stays our own switch for now. A failing start never loads the old town (one reload, then "The town didn't load. Please retry."). Decisions: `2026-12-06-world-engine.md`, `2026-12-07-world-engine-audit.md`, `2026-12-08-world-engine-lights.md`, `2026-12-08-world-engine-finish.md`; town page: "The world engine".
- **Everything the old town drew is in 3D (Dec 8)**: the sun or moon and the clouds (the old renderer's own pictures and places, `SkyPainter.place`, as `Engine.skyPic`, only where the sky shows); the stars (one static set, twinkled in the shader); the "zzz" (crisp labels); an item's loop frames (a patch over the still); your trail (droplets on foot, a ride's marks; no ring on a ride); a ride on its way keeping your box and tag; snow caps on town walls and the Colosseum (`Block.caps`, in the block shader).
- **A boss's home keeps its own lights** (its doorway's lamplight, its lantern): a lit doorway counted as a window and went dark. The 3% stays for the rows' windows.
- **Fixed on the way**: `tapPoint` and `boxDraws` boxed a building round the camera's column, not its own (why zebra-home and Folio's corner couldn't find their homes); a tag carries its person's index (two players of one name were mixed up).
- **No per-frame allocations** in `town/engine3d.ts`: the frame's closures are methods, the label keys are cached, the labels' record is reused, the chips' order and the lens's settings are kept; the sky asks for its pictures without making closures.
- Earlier on this branch: the lights (Eric: "a couple windows in a couple of the buildings lit is plenty"), section 6 (1, 3, 4), neon's audit, the statue's close-up, exact far taps, the specs' hooks on the engine.

## Player-visible
At night: the moon, stars and night clouds over the 3D town; by day and dusk the sun and clouds. A boss's doorway and lantern shine at night. Away players show their "zzz"; items play; rides leave their marks, running leaves droplets; snow sits on the town walls' tops while it snows.

## Checks changed (old → new). No spec or guard test edited.
- Hooks read the engine: `__townRide` (`anim`, `frame`, `facing`, `view`, `marks`, `ring`), `__townYou().item`, `__townHere` (`drawn`, `tag`) from `Town3D`; `__townAt("lamp")` / `("light")`: old `render.ts lampAt/lightAt` → new `Town3D.lampAt/lightAt` (the lamp's glass; a home's light at its body's color nearest the middle, not Folio's white-hot glint, which the old point missed by 1-2 px).
- Added (unit): `world-engine.test` "a block with `caps` marks its walls …"; "a handful of windows lit …" + a home keeps its lights.
- The old renderer is unchanged.

## Red on the full suite (run 47968986097), now
Locally green, phone and computer: `town-afk` :76, `town` :382 (lights), :651 (Folio), :1502 (rides), :1827 (rides lazy), :1934 (item), `zebra-home` :285 (already in `e2e/areas.json`; cause: `tapPoint`), `town-rows` :101 (didn't reproduce locally on this head), plus `town-fixed` and `town-street-render`'s engine tests. App unit tests: 3,539 pass.

## Measured (`scripts/town-render-pass.mjs`, night, 3 runs each, before = 16702ca2, after = this head; medians)
| | our code ms | mean frame ms | draws | triangles |
| --- | --- | --- | --- | --- |
| phone before / after | 8.51 / 8.53 | 98.9 / 99.2 | 52 / 56 | 12,559 / 12,933 |
| computer before / after | 4.35 / 4.20 | 73.8 / 74.4 | 54 / 58 | 12,565 / 12,937 |
The new draws are the stars, the moon and the clouds; the triangles, the homes' own lights. Our code's time is the same within its spread.
`@perf` town specs (perf.spec.ts :642 ×2, :704, :749, :760, :1017): red on 16702ca2 too, the same way (they read the old renderer's picture service and atlas: null, or its baked files still open, with the engine). Follow-up, not this PR.

Stills: `notes/assets/world-engine-finish/` (`night.png` and `dusk.png`: every key size; `phone-night.png`, `computer-night.png`). Lane: full (`full-e2e`).
