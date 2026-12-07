# World engine: the look pass (Fable, high)

Branch: `claude/world-engine` (continue on it; `git pull` first). Read `notes/pr-body-world-engine.md`, `docs/decisions/2026-12-06-world-engine.md`
and the town page (`docs/areas/town-square.md`) on that branch, then `packages/app/src/world/` and `packages/app/src/town/engine3d.ts`.
Effort high: drawing and lighting with a frame budget (CLAUDE.md effort rules).

## Where it stands (Dec 7, midnight Central)
The 3D town (`/town?engine=3d`) matches the old renderer at 6 spots x 8 headings x 3 zooms (sheets in `notes/assets/world-engine/spin/`).
Eric tested it four times tonight; latest verdict "looking better now". In: the old camera number for number; whole blocks with every
face's art; a block left out only across the camera-to-pawn sightline; against a row behind the camera the camera turns to face it and
that heading sticks; sharp figures; the old shadows; table games written only on a move; `?ride=<id>` (e.g. `riding-chirp`).

## Eric's words for this job (Dec 7)
"if we're doing this on the new engine, you'd think we would actually be able to even improve on the look a little bit ... as opposed to
being like, let's cut corners to make it faster ... make it look a bit nicer and feel like the animation, the lighting ... that's the
point of designing your own engine, is that you can have total control." And the bar from the start: "butter smooth on a laptop with
battery ... it's a pixel style game ... it must be smooth and the code clean."

## The job
Each item small, cheap, and its own toggle in settings so Eric can keep or drop it:
1. At dusk and night, street lamps cast soft light pools on the ground and nearby walls (a few lights in one shader, or baked per lamp).
2. Lit windows glow softly at night.
3. Sky and fog colors ease with the hour.
4. Smooth camera easing when turning and zooming that keeps today's feel (no added lag to input).
5. Anything else that clearly lifts the look at near-zero cost (your call; name it).
Nothing that was matched to the old town may regress: re-run the spin sheets after and check every cell.

## Bars and output
- Frame time measured before and after each item (laptop CPU 1x/4x and a phone profile), in the PR body's table. Draw calls stay ~40.
- Before/after stills for each item (day, dusk, night; laptop and phone) in `notes/assets/world-engine/look/`, one sheet per item.
- Update `notes/pr-body-world-engine.md` (a "Look pass" section: each item, its toggle, its cost) and the decision note.
- Push work in progress at each real step; when ready, write `notes/PREVIEW-READY` with the commit SHA and push. The director deploys
  the preview and tells Eric. Don't open a PR; don't message anyone.
- Commits end only with `Claude-Session: <your session URL>` (no Co-Authored-By). American English. Work lean (CLAUDE.md).
