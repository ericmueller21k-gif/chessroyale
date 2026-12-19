# Brief: a floating "!" over the dungeon gate in Chess Town (Dec 19)

**Eric's words (Dec 19, with a phone screenshot of the west gate dressed for the holidays: candy-cane posts, wreath, lights):**
"can we put like a big, let's put like a big exclamation above this like thing, so it's clear, like a floating, like simple up and
down sort of like 3D looking kind of exclamation, or not like super 3D, but like just like a little, just basically so people see
that it's there."

## What to build
- A big "!" floating above the west gate's arch in Chess Town, only while the gate is dressed (`dress === "holiday"`, see
  `packages/app/src/town/dungeon-gate.ts` `gateDress`; admins see it now, players once the dates are set).
- A slow, gentle up-and-down bob (about 1.5–2 s a cycle, a few pixels), not the maze's quick 0.28 s hop.
- A little 3D: a pixel-art "!" with a darker side/edge and a light highlight, in the game's pixel style. Not a full 3D model.
- Readable at a glance on a phone at the town's normal zoom; sits clear above the wreath, not covering it.

## Reuse first (CLAUDE.md "simple beats flashy")
- The maze already has a "!": `packages/app/src/dungeon-tokens/dungeon-tokens.css` `.dt-bang` (+ `DungeonTokens.tsx` ~line 421) and
  `.mc-bang` in `packages/app/src/styles.css`. Reuse its look if it fits.
- Pick the cheapest way to draw it in the town (`packages/app/src/town/render.ts` and `engine3d.ts`: the gate is the box at
  `DUNGEON_PLACE.lot`, already found for taps at `engine3d.ts` ~1843/1870). Either one baked picture drawn in the world at the
  gate with a per-frame y offset, or a page element placed over it like the maze's. Choose the one with the least code and no
  extra cost per frame when it isn't on screen; record the call in a ~5-line decision note in `docs/decisions/`.
- It must stay put against the gate as the camera pans/zooms (no drift, no lag behind the gate).

## Checks (light/targeted lane, effort high)
- `node scripts/impact.mjs <files>` first, `--diff` before pushing.
- Typecheck, the app's unit tests you touch, and the town specs the impact map stars. Watch out: `e2e/town-street-load.spec.ts`
  counts pictures (it already visits with `dungeon=0`).
- Frame rate: this changes town drawing, so run the town `@perf` spec(s) (`npx playwright test --grep @perf --project phone`,
  under `flock /tmp/e2e.lock`), and report the numbers vs main.
- Key sizes sheet: `node scripts/key-sizes.mjs <out.png> "/town?sky=day&dungeon=1"` (or the right scene). The "!" must show and look
  right in every cell. One phone still of the real town screen for Eric (not an asset sheet).
- Update `docs/areas/` (the town or dungeon page, whichever covers the gate) in the same branch.

## Branch and report
- Branch `claude/gate-bang` from main. Push at each real step. Don't open a PR; write the PR body to
  `/tmp/pr-body-gate-bang.md` (never commit it) and put its text in your report. Commit messages end only with the
  `Claude-Session:` line of your session, no Co-Authored-By naming a model.
- Report to the director by send_message: what you built, why that way, the perf numbers, the stills' paths on the branch or as
  attached text, and anything you weren't sure of.
- Standing security rules: never print env vars, read auth/config files, inspect /proc, force-push, push empty commits, rebase a
  pushed branch, or disable TLS verification. American English everywhere.
