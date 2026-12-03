Branch: `claude/perf-town-1` (from main `0a3ca68d`). Title: **Town: keep the buildings' plans while the camera stands still**

The performance hunt (Eric, Dec 3: "where things can be refactored to be optimized for performance without suffering on quality"),
the town's first fix. Findings: `notes/perf-town.md` on claude/director-notes.

## What changed

- `render.ts planBoxes`: when the camera stands still (the town at rest), the town works out each building's plan, meaning where its
  walls, back and roof fall on screen, only when something the plan reads changes. Those inputs are the view's numbers, the camera's
  focus, the near cut and the sight lines (`planInputsSame`, a key of 26 numbers, no allocation). The boxes, their art and the grid are
  made once, so with the same inputs the plans come out the same and the frame keeps last frame's. Walking, the camera moves every frame
  and the plans are worked out as before.
- `__townGrid()` adds `frame` (frames drawn) and `planned` (how many worked the plans out).
- `scripts/perf-town.mjs`: the town's measuring probe (home, the town at rest and walking, home after leaving; a slowed phone; `profile=1`,
  `trace=1`, `device=computer`).
- Docs: `docs/areas/town-square.md` ("The drawing"), `docs/decisions/2026-12-03-town-still-plans.md`.

## Player-visible changes

None. The picture and its timing are unchanged.

## Before and after

All headless Chromium on an iPhone 13 (390 x 844), main and this branch built the same way, taken in turn. Headless WebGL is software
(SwiftShader), which sets the frame rate here (13 to 19 fps either way), so our JS a frame is the number to compare.

| | main | this branch |
|---|---|---|
| The buildings' plans, ms a draw at rest, CPU 4x (V8 profile of 300 held draws, 2 runs each) | 1.32, 1.87 (16% of the draw) | **0.01, 0.02** |
| Our JS a frame at rest, CPU 4x (medians of 4) | 13.2 ms | **11.6 ms** (−12%) |
| Our JS a frame at rest, CPU 1x, phone (medians of 4) | 3.29 ms | **2.65 ms** (−20%) |
| Our JS a frame walking, CPU 4x / 1x phone / 1x computer | 14.3 / 3.57 / 4.10 ms | 15.6 / 3.85 / 3.99 ms (unchanged, within the runs' spread) |
| Layouts and style recalcs a second at rest | 0 and 0 | 0 and 0 |

**eric.md's frame-rate guard** (the town's frame loop changed): headless, phone 390 x 844 and computer 1440 x 900, 5 s walking, the
medians of four runs taken in turn: phone 18.0 → 17.3 fps, computer 16.2 → 16.6 fps (runs 15.7 to 18.5 and 15.1 to 18.1 on main, 16.2 to
18.3 and 16.1 to 16.9 here). Software WebGL bound both ways: no change beyond the runs' spread.

**Same pixels:** a scratch build (not in this PR) that always planned fresh and, whenever the key said nothing had changed, compared
every fresh plan, field by field, with the one it would have kept: 429 such frames over rests, three walks, four headings and three
glides, on a phone and a computer, 0 differences.

## Checks

- `npm run typecheck`; the town's unit tests that use the renderer (`town-bake`, `town-controls`, `town-door-tap`, `town-doubled`,
  `town-paint-lazy`, `town-picture-service`, `town-tags`: 83 passed).
- `e2e/town-street-render.spec.ts` "only what's near", phone and computer: passed.
- Changed checks (old → new): "only what's near" gains one check first. At rest, no frame works the buildings' plans out again over half a
  second (`__townGrid().planned` doesn't grow while `frame` does). Its `missed` checks are unchanged, and they still cover what the kept
  plans must reach. No check removed.

Lane: targeted (the town's frame loop). Specs the PR runs: the town square's (`e2e/areas.json`).
