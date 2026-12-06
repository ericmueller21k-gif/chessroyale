## Status: not ready to ship (findings and a work-in-progress rule)

Eric, Dec 6 (22:53, his laptop): walking down a street, the buildings near the camera on one side look like paper-thin fronts that stop
in mid-air, their bottoms cut at a slant, the street showing under them; the other side runs solid to the bottom of the view. "If we
can't find a fix, don't ship it." This branch finds the cause and has a rule that fixes that street view, but the rule leaves a new kind
of fragment elsewhere, so per the brief it isn't shipped. Nothing here should be merged as it stands.

## The cause

`render.ts` cut the near side part by part. A building's front (and a home, a shed) was left out when its middle stood more than
`streetNearCut` (0.9 squares) nearer the camera than you (`nearCut`), whichever side of the street it stood on. Each other part of the
same box went by its own test in `boxes.ts` `planBox`: a wall only when wholly nearer than that, and a roof face when any corner was. So
a building beside the street, passing the camera, kept its far wall pieces and lost its front and roof: a wall standing alone, cut at
a slant where the cut line crosses it, with no top and nothing under it. Which side shows it depends on which way the fronts face:
on Seam Avenue the fronts face west, so the boxes on one side are mostly behind their fronts (cut) and on the other mostly in front of
them (kept). Main, Seam Avenue looking north (left of each pair below), shows exactly what Eric describes.

## The rule on this branch (work in progress)

`boxes.ts` `betweenCamAndYou`, `render.ts` `planBoxes` and `nearCut`, `feel.ts` `streetCutHalf`: **a building is drawn whole or left
out whole**. It's left out only when it stands between the camera and you (its footprint nearer than the cut and across the line from
the camera to you, within a square of it either side) or reaches past the camera's near plane; every other building is planned whole,
nothing of it cut away (`planBox` gets no cut), and its front and parts go with its box.

- **Fixes the street view:** on Seam Avenue the near buildings on both sides now run solid to the bottom of the view, roofs on, no
  lone walls (`01-seam-ave-main-vs-whole-boxes.png`, `02-…`). Your pawn stays visible: what stands between the camera and you is still
  left out, whole.
- **Leaves a new fragment** (`03-new-fragment-smudgys.png`, camera turned 60 degrees beside Smudgy's Art Gallery): a home right beside
  the camera now draws its hedge roof block and slivers of its front (the banner, the easel), but not the walls under them, which reads
  as a broken building where main showed nothing. And at the start, a red roof shard at the screen's edge (`04-start-edge-shard.png`) from
  a building beside the camera; the near-plane part of the rule removes that one, not Smudgy's.

## What it would take to ship (the "closed block" Eric described)

Eric (23:00): "make the building object something that has a switch for fillable ... buildings that are coded get filled ... There
shouldn't be random gaps." Today a box isn't closed: 98 of 188 boxes have one or both sides skipped because a neighbor covers them
(`coverSides`, `hideL`/`hideR`), and a wall seen edge-on or past the near plane is dropped whole while its roof stays. To make every box
read as a solid block from any angle, with nothing floating:
1. Draw a box's skipped sides whenever the neighbor that covers them isn't drawn this frame (or always, as a plain fill in the wall's
   own color where there's no art), so no side is ever a hole.
2. Clip roof faces and walls at the camera's near plane (keep the part in front) instead of dropping a face that has a corner behind
   it, so a building beside the camera is cut cleanly by the screen's edge, never left as a floating roof.
3. Keep the whole-box rule above for what's between the camera and you.
These touch the box planner's core (`planBox`'s walls and faces) and belong with the structural rebuild the director is planning
("a core codebase for the town, buildings and movement"): a closed-box model makes 1 and 2 the default instead of special cases.

## Not done here

- **Zero frame cost: not measured** for this rule (it computes four corners a box planned, the same order of work as `planBox`'s
  walls). Measure at 1360 x 948, DPR 2, CPU 2x and 4x before shipping.
- **The signs** (commit "Town signs: …", work in progress): the lettering is now drawn at its front's own scale with no snapping and no
  vanishing; its Battle Tower before-and-after stills still need taking (the first attempt's crops missed the sign).
- Frame tool for this work: `scripts/town-walk-frames.mjs` (a walk on the page's fake clock, `stops=1` for the same places in any
  build, `heading=` to hold the camera).

## Checks

Ran: `npm run typecheck`. Not run: the town's e2e and unit tests on this rule (it isn't to be shipped as is).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuCfiseX2hKBKfmY75
