# Gravity Well, round 2: the look (handoff from round 1, Dec 10)

Round 1 built the rules and a stand-in. Round 2 draws it. Read `docs/decisions/2026-12-10-stranger-gravity-well.md` first, then the
storm's two notes (`docs/decisions/2026-11-27-stranger-storm-art.md`, `2026-11-27-stranger-polish.md`): Eric's bar is the storm as it is
on main, drawn offline in the same pixel style and played back, with about the same amount of motion.

## What is there now

- **Rules:** `packages/chess/src/bosses/stranger.ts`, "His other ultimate: Gravity Well" (`wellCandidates`, `wellFrom`, `pickWell`,
  `strangerBattle.applyWell`, his sheet's `gravity` step). Nothing in round 2 should need to change them.
- **What the screen gets:** `boss.powers.stranger.well` = `{ at, before, moves: [{ from, to, piece, side }], loss }` and
  `stranger.ult === "gravity"`. `moves` is every pulled piece with its start and end square: all the art needs to drag them.
- **Timing:** `WELL_SCENE` in the same file (`squeezeAt` 500, `ms` 1900 today). `STRANGER_FX.gravity` is `WELL_SCENE.ms`, which the
  server and solo both wait, clock included. Lengthen the scene by changing these two numbers and adding beats beside them, as
  `STORM_SCENE` does. Its banner is in `POWER_BANNERS.gravity` (`boss-timing.ts`): the whole banner plays before the scene's clock starts.
- **The stand-in:** `packages/app/src/components/Stranger.tsx`, "His other ultimate: Gravity Well": `wellView` (the moment's view: only
  the banner), `wellBoard` (the board shows `well.before`, still, until `squeezeAt`, then the real position, so the pieces slide),
  `wellNow`, and the `gravity` entry in `STRANGER_UI.moments`.
- **Frames:** `node scripts/frames-stranger-gravity.mjs <dir> phone|desktop [dark]` (stills at the beats and a GIF) and `... sheet`
  (every key size). Update its `LEAD`, `SCENE` and stills as the scene grows.

## The hooks, beat by beat (Eric's order)

1. **The lob.** He stays where he stands (`pm-stay` is already on `wellView`, so the boss bar's figure and the computer's side figure
   stay up). Add his poses to `characters/stranger.ts` (underhand toss; hands out wide; pushing in; hands together) and give the moment
   a kit animation: the `gravity` entry has no `kit` today because his `ultimate` animation is the storm's leap off his place. The orb
   flies from his hand (`homeOf`, `cornerOf` in `Stranger.tsx` give where he stands on each layout) to the board's exact center.
2. **Into the board, the ripples.** Reuse `Ripples` (the storm's, `THROW.rippleMs`, `rippleGap`) recolored purple: one, another, then a few.
3. **The beams and the dome.** Pre-drawn frames, as `scripts/storm-art/` makes `stranger-storm.webp` and `stranger-rift.webp` and
   `StormRing` / `StormRift` play them (`STORM_ART`, `RIFT_ART`, `sheetOf`). The rift's beam light recolored to black-light purple is
   the starting point. Draw it in `STRANGER_UI.board`'s `over` slot while a `gravity` moment is in `moments`.
4. **The pulses.** Take the pulled pieces off the board and draw them in the scene, as the storm's thrown pieces are (`nudged`,
   `thrownAt`, `strangerBoard`'s `withoutSquares`): `wellBoard` returns `well.before` less `moves[].from` while the scene draws them
   budging from `from` toward `to` in steps, each step with a color pulse of the dome and his push.
5. **The squeeze.** At `squeezeAt` they land on `to`; `wellBoard` returns null from then (the real board has them there already).
6. **The fade,** from the board up to the dome's tip.

## Also owed

- His line for it (today none plays) and its sounds, reusing his where they fit.
- Words: `power-words.ts` (his card says only "Storm of Two Worlds"), the tower's floor screens if they name his ultimate, and one
  plain line in the players' Handbook (`packages/app/src/handbook/content.ts`; read `docs/rules/writing.md`).
- The dock's "Pieces pulled in." was checked by length only (no longer than the storm's short lines): measure it on a 360 px phone as
  `e2e/stranger.spec.ts` does for `STORM_SHORT`.
- `@perf` on a phone once the drawing lands, and the side-by-side sheet against the storm's stills.
- The e2e check added in round 1 (`e2e/stranger.spec.ts`, the last test) reads `.pm-gravity`, `.pm-stay` and the pieces' squares
  first and last under its screen: keep those true or update it with the scene.
- Not simulated: how the well changes his floors' win rates. One raid sim at one setting if the director wants it.
