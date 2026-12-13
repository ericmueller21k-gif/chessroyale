# Brief: no hard black shadow under any boss, the Stranger's tower entrance first (Eric, Dec 13)

Model Opus, effort `high` (drawing and rendering). Lane: targeted. Branch `claude/no-boss-black-shadow` from main.

## Eric's words (Dec 13)
"I think maybe it was the stranger in the battle tower... when he walked in from the elevator... He still has like a black shadow,
like that's force drawn under his sprite, which we're trying to get rid of all those. Like because he just has the normal shadow, but
like there's like a pure black shadow that's drawn underneath him... it seems to be gone in other spots. So we need to make sure the
bosses don't have that like hard coded black thing on them."

## Background
- Dec 4 (`docs/decisions/2026-12-04-boss-stage-center.md`, "Shadows"): every boss's own ground shadow layer (a dark ellipse, the
  Stranger's black bar, Don Dough's grey line) is left out by "one rule in the shared drawing path". Some path doesn't go through it:
  most likely the battle tower's canvas scene (`packages/app/src/town/shops/tower-floor-scene.ts`, the tower floor and its elevator,
  `packages/app/src/tower.ts`) or another canvas/town path that draws a boss's kit frames directly.

## The job
1. Reproduce: the Stranger's tower-floor entrance from the elevator (floor 10; test switches in the tower, see docs/areas for the
   tower and the Stranger). Find the path that draws his kit's shadow part.
2. Fix the cause: every path that draws a boss's (and the God King's) frames leaves the kit's own shadow layer out through the same
   shared rule (one function, not a second copy). The scene's own soft shadow (the "normal shadow" Eric sees) stays.
3. Sweep every other place a boss figure is drawn (the town, rooms, the tower, cutscenes, end screens, select, previews: grep the kit
   drawing calls) and make sure none draws that layer.
4. A guard so it can't come back: a unit test that every boss-drawing entry point goes through the shared rule (or that the drawn
   pixels of each boss's idle frame on the tower path hold no shadow-layer pixels). Ask the director before adding it to eric.md.
5. Frames: `npm run frames:character` / the tower scene stills before and after, the Stranger and two other bosses; a short strip for Eric.
- `node scripts/impact.mjs` first and before pushing. Push work in progress; write `notes/pr-body-no-boss-black-shadow.md` on
  claude/director-notes; report with send_message. Don't open a PR.
Standing rules: American English; commits end only with the Claude-Session line; never force-push; no secrets.
