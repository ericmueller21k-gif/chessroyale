Title: The town's loading bar: smooth 0 to 100, with what's loading underneath

## What changed
- **Why it froze near 50%:** the card had two steps. The 3D engine's whole start (50% to 100%) moved only as its pages decoded; before
  them it downloaded the engine's code (about 500 KB with Three.js, asked for only then), after them the bar sat at 100% for 2 to 2.5 s
  (phone 4x) through the build, every shader compiled in one 1.15 s task, and the first frame.
- **20 real pieces** (`town/load-steps.ts`, `LoadBar`): the files (a line per district as it lands), fonts, pictures placed, name tags
  made (the picture service's queue), items, rides, the engine's code, its pages, the streets, the engine, the uploads, soft shadows,
  houses, lamps, the scene, signs, tables, each shader by name, the first view. Weights from measured times (`TOWN_FEEL.loadWeights`).
- **The engine's code fetched beside the pictures** (`engineModule`), not after them.
- **Shaders used a program at a time**, a frame every `loadSliceMs` (`Engine.warmUp`): the 1.15 s task is now at most about 0.5 s.
- **The card:** newest line plus the three before it, faded, fixed size (no shift); the bar eases on the compositor (CSS transition),
  only up, 100 only when drawn. Lost-context reloads use the same card ("Loading the town's pictures again…").
- Decision: `docs/decisions/2026-12-08-town-load-bar.md`; town page's loading screen and "Its load" updated.

## Player-visible
The loading bar moves the whole way from 0 to 100, and lines of what's loading roll by under it (about 45 in a load).

## Measured (local server, headless, swiftshader; 3 to 4 runs)
| | card time before | after | bar's longest stand-still before / after | longest task before / after |
| --- | --- | --- | --- | --- |
| iPhone 13, 4x slowed | 4.08-4.23 s | 4.11-4.62 s | 2.0-2.5 s / 0.23-0.39 s | 1.15 s / 0.49 s |
| computer (1440 x 900) | 2.47-2.58 s | 2.46-2.54 s | 1.7-1.8 s / 0.08-0.23 s | 0.94-1.06 s / 0.77-0.93 s* |
Without slicing the shaders the phone ran 4.18-4.43 s: slicing costs about 0.1 s, within run-to-run noise. *The computer's longest is the
first frame on the emulated GPU. On a real network the engine's 500 KB no longer waits behind the pictures (not measured here).

## Checks changed (old -> new)
- `town-street-load.spec.ts` (old renderer's load): its steps `toEqual(["Loading the town's pictures…", "Building the town…"])` -> first
  and last lines those two, and more than 15 lines (`__townPaint().loadSteps`).
- `town-street-render.spec.ts` lost-while-loading: loses at a line starting "Loading" (was "Loading the town's pictures": the newest line
  now names the district).
- Added to `town-street-render.spec.ts` "/town (Dec 7: the world engine…)": the 3D load's lines in piece order, at least 20, each once,
  first "Loading the town's pictures…", last "Drawing the first view…", "Compiling the walls and roofs…" among them; the bar only goes up.
- Added `packages/app/test/town-load-steps.test.ts`.
- `zebra-home.spec.ts:285`: its own glide and 5 s poll for the bakery before `tapInTown` removed (`tapInTown` glides itself, 20 s);
  `:111` "the bakery comes into view" 5 s -> 20 s (a glide's budget, as `tapInTown`'s). `claw.spec.ts` `intoFunhouse`: the same glide
  and 5 s poll before `tapInTown` removed. Why: the glide steps at most 0.1 s a frame, and CI's phone draws one every 0.4 to 0.8 s
  (run 48114566095's flake; `docs/decisions/2026-12-08-glide-budget.md`).
  Ran: zebra-home:286 x20 phone and desktop (40 passed), claw.spec phone and desktop (2 passed), typecheck.

Ran: typecheck; unit town-load-steps, town-baked, town-controls, town-picture-service; e2e the three tests above (phone and desktop);
`@perf` "Chess Town" phone (6 passed; longest task 490 ms). Stills: `notes/assets/town-load-bar/` (`key-sizes-mid-load.png`,
`phone-load-strip.png`). Lane: targeted.
