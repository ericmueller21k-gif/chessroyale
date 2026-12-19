# The minions stand in the maze as themselves

Dec 18, 2026. Eric: "plug them into that module", once the maze (#1511) and the minions (#1513) were both on main.

## What changed

- Each minion has a `walk` beside its `spot`, and `scripts/bake-dungeon-minions.ts` bakes `idle`, `walk` and `spot` into one small
  picture a kind (under 3 KB), with each frame's time in `minions/sheets.ts`. This is the Abominable Snowman's map figure's way (#1504).
- The maze's `MINION_SHEETS` holds those three sheets in place of the elf for every kind. A sheet now carries its own frame times
  and an "it saw you" row, and a figure drawn facing east is mirrored when it looks or walks west.
- A fight is against the minion's own kind (`bossOf`), in place of the stand-in.

## Why baked pictures

Eric's rule: nothing slows the frame rate, and art loads once as you enter the dungeon. A baked sheet is one image request a
kind and no drawing code in the maze. A unit test fails when a drawing changes and the bake wasn't run again.

## The snowman waits

The director's note (Dec 18): a dungeon boss is not wired into the maze before its kit is on main. `bossOf` asks the roster and
`hasKingAttack`, so the Abominable Snowman keeps the stand-in today and fights as himself once his kit lands, with no change in
the maze. His sheet joins `MINION_SHEETS` in the snowman's own work (`bakedSheet` takes it as it is).

## Not measured here

No browser runs where this was built: the frame's cost was argued from the code. CI leaves `@perf` out, so the director ran the
maze's `@perf` check on the PR before merging (Dec 19): our part of a frame 2.27 ms on average, 3.6 ms at the 95th percentile, and the
GPU ratio 0.56, which passes.
