# The town engine, PR 1: walls from the scene (Dec 6, 2026)

Eric, Dec 6: "i honestly care most about this town not being laggy any more its a joke"; the lag is on his laptop on battery; "it doesnt
matter which device it is, good code will fix the issue." The picture must stay exactly as it is. The plan is
`notes/town-engine-plan.md` on `claude/director-notes` (section 2 and its PR 1 row); the brief is `notes/briefs/town-engine-pr1.md`.
Area page: [town-square.md](../areas/town-square.md), "The town engine (Dec 6)".

## What changed

Every wall drawn in strips (fronts at a slant, sides, backs, sheds' and hedges') is no longer worked out strip by strip on the CPU. A
wall drawn is one **row** of 24 numbers in a small float texture: its foot's two ends on screen and their scales, its near cut, its strip
count, its picture's place on the atlas, its alpha, light step, smoothing and snow. The vertex shader makes its strips from that row with
render.ts's own formulas (`scene.ts`, `scene-gl.ts`). At night the wall's cut out of the light layer is a second row. Glows, signs, roofs
and the upright fronts (one picture each) stay on the CPU in this PR. `?scene=cpu` draws the strips the old way, and `__townScene(cpu)`
switches between the two for tests.

## Calls made

- **Walls go into the stream's own draw, not a draw of their own.** A frame draws far to near, so walls interleave with roofs, props and
  figures. A draw call for each run of walls would mean hundreds of calls a frame, which costs more than it saves. Instead the painter's
  vertex buffer starts with `SCENE_IDS` vertex ids that hold no data (512 rows of 96 slots, 2.4 MB). A stream that holds a wall draws
  its span from the first wall to the last through an index list: its own vertices in order, and the wall's slots where the wall was
  drawn. Before the first wall and after the last it draws as before. The shader treats any id below `u_scene` as a slot. A frame is
  about 13 draw calls (9 before).
- **The index list is built by block copies.** Written index by index (every vertex, and six indices a strip), it cost the flush 0.71 →
  0.90 ms at CPU 4x by day, most of what the walls saved. Now one array holds every vertex id in order and each row's strip pattern,
  made once, and the list is `copyWithin` slices of them (`SceneIndex`): a copy a run of vertices and a copy a wall, nothing allocated.
- **Rows are taken per draw, not per part.** Nothing that places a strip stays the same between frames; only the camera's numbers change
  them. So the GPU keeps no per-wall data, only the slots' pattern. Taking rows per draw also covers a wall drawn twice in a frame and
  its cut, which needs a second row. This differs from the plan's "one vertex buffer of every wall's slots". PRs 3 and 5 add their kinds
  to the row's first number and the shader's switch. A roof face's texture points fit in the row's 8 spare numbers or in a static
  texture.
- **A cut is the whole wall's shape, unclipped.** A strip's cut was clipped to the boxes of the lights its box touched. A light's pixels
  lie inside its box and the layer holds nothing else, so cutting outside those boxes changes nothing. A wall is cut only where its ends'
  box (`wallReach`, never too small) touches a light. The same pixels, and no per-strip box tests.
- **The shader works from the wall's nearer end.** The first version computed a wall's end as `(k0 x0) / k0` with the GPU's approximate
  division. That came out a float32 step off, and since a wall's end is a vertical line, a whole column of pixels flipped (1,286 pixels
  on a phone still). Now each edge is `x0 + t (x1 - x0)` or back from `x1`, and the wall's own ends are taken as they are.
- **The rows' upload turns premultiplying off.** The painter uploads pictures premultiplied, which multiplied the rows' numbers by their
  4th value. The rows are uploaded with it off.
- **A side's tap box is worked out only when it's read** (`wallBox`, the strips' affines without their drawing), as before.
- **Where the scene can't draw a wall** (a clip on, more strips than slots), its strips are drawn on the CPU as before.
- **The stills script gained a same-frame mode** (`scene=1`): each spot's held frame drawn by the scene and by the CPU's strips. Bots
  wander differently from run to run, so build-against-build stills can't isolate the walls: `?scene=cpu` against the base differs as
  much as the scene does. Added spots: dusk and three with the camera part way round.
- **The measuring script takes `dpr=`** (the plan's PR 0 adds it too; whichever merges second takes the other's line).
- **One focused e2e check** in `e2e/town-street-render.spec.ts`: the held frame by the scene against the CPU's strips, at night with the
  camera part way round.
