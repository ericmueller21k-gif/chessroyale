# The town specs' slowdown (H1, Dec 11): findings, no change

**Cause: the world engine's loading curtain (#1333, Dec 9), not the e2e path.** Every town entry now waits about 1.5 s longer
behind its card (locally; more on CI's runners and with several pages), and that is all the extra time. Eric's "load first, then
show" rule covers that wait, so per the brief nothing was changed and branch `claude/town-specs-speed` was never pushed.

**Timing (local, phone project, the shared e2e path, one worker; this container's Chromium headless shell at nice +10):**
- town-chat:409 ("at most 100 lines", 1 town): 3.6-4.8 s at 60a01e46 → 4.7-5.6 s on main (3 runs each).
- town-chat:1417 (two players and a guest, 3 towns): 19.6-20.4 s → 24.8-29.9 s (+25-47%, the CI step). Per step (custom
  reporter): the three `data-ready` waits went 2.3/3.3/3.2 s → 4.5/5.2/4.7 s; every step after the towns show is unchanged.
- One town to `data-ready`: 2.5-3.5 s before → 3.5-4.5 s on main. Main with `?engine=old`: 3.3-3.4 s, its load (1.45 s plus
  0.6 s warm-up) the same as before. At 2c627616 (#1333 alone) the 3D load is already 2.9-3.1 s, as on main (2.85-3.1 s): the
  rooms PRs (#1342, #1344, #1347) added nothing to the street's load.

**Where the 3D load goes (`__townPaint().loadSteps`, ms):** pictures to the GPU (`upload`) about 600; one shader compiled
synchronously (SwiftShader has no parallel compile) 590-770; the first frames (`frame`) 300-550; unpacking pages for 3D 190-200.
The rest (files, place, make) matches the old renderer's.

**Ruled out:**
- `penDrawsAll` (helpers.ts): a town load writes six console lines (GPU driver notes and one three.js line), so the listener costs nothing.
- A frame loop that ignores `__townHold`: the engine has none; holding stops it as before.
- The rooms on the engine: see above.
- Steady frames after the curtain: the same rAF rate as the old renderer here (about 64 ms a frame in both).

**Possible levers (all touch the curtain or the engine, so Eric's or the town lane's call, none taken):** compile that one
heavy shader faster or split it; upload fewer or smaller pages at the start; fewer warm frames on software GL. A browser shader cache
shared across test contexts would need persistent contexts (it changes test isolation), so not proposed.
