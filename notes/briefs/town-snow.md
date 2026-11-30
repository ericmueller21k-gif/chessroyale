# Snow in the town (branch `claude/town-snow`). Fable, high. Light-to-targeted lane: the drawing changes, so frames on a phone and @perf.

high: the town's drawing on every phone; a slip costs frame rate or looks wrong in one of the sky's looks.

Eric, Nov 30: "a snow version… draw snow around the town, and then have a light snowfall, and then snow on the ground, and like snow on the
roofs or stuff"; "I want it to be able to run in the three different modes that the town runs in" (the director reads that as the sky's
looks: dawn, day, dusk and night; say in the PR if the code shows another meaning); "toggleable… we could just toggle it for the next 60
days or something". Eric's standing rules: simple beats flashy (least code, least lag on a phone, reuse what works); old phones aren't the
target (iPhone 13 mini / 15 are the floor); nothing hidden, nothing shifts.
Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/town-square.md` (the sky's looks and their tint, the
lights, the painter and its shader in `town/paint-gl.ts`, the picture service), and `docs/rules/eric.md`.
Build, the simplest way that looks good:
1. **Snow cover** on what faces up outdoors: roofs, the ground and grass, the park, the tops of walls, lamps and benches where it reads;
   paths and streets lighter, like trodden snow; walls and signs untouched; never inside a building's room. Prefer one uniform in the
   existing shader (as the sky's tint is) over new baked pictures; if the roofs need a mask, make it from what the painter already knows
   (a roof is drawn as its own part).
2. **A light snowfall**: a few dozen to a hundred soft flakes drifting over the street town, one draw a frame, fewer with reduced motion
   (or none), paused when the page hides.
3. **Every look**: dawn, day, dusk and night each right (night: snow blue-gray under the moon, warm under the lamps and windows the lights
   already draw).
4. **The switch**: `SNOW` in `packages/core/src/settings.ts`: `{ from, until }` dates (Central time) and `/town?snow=1|0` to force it
   either way (for Eric and the tests). Ship with the window EMPTY (off for everyone): Eric turns it on after he's seen it, a one-line
   change ("the next 60 days").
Proven by: typecheck; a unit test for the switch (the window's edges, the query forcing both ways); one focused check in an existing town
spec (snow on with `?snow=1`, off by default; the cover's uniform set; flakes drawn); the @perf town spec before and after
(`npx playwright test --grep @perf --project phone`), frame time within noise; frames on a phone with real taps walking the street.
**Stills for Eric** (orphan branch `stills/town-snow`, never under `docs/`): the street town in each look, dawn, day, dusk, night, on a
phone and on a computer (8 stills), and one before/after pair. A decision note of about five lines; `docs/areas/town-square.md` updated.
Push work in progress at each real step. PR body in `.pr-body.md` (at most 40 lines: what changed, player-visible (none until the window
is set), changed checks old → new, lane). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments.
Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
