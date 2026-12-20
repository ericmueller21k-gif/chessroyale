# Brief: a pair of minions in the token maze, fought at once on two boards (Dec 20)

**Eric's words (Dec 20, after playing the dungeon through to Santa):** "I didn't play any of the 2 guys in the dungeon. There were
supposed to be like a pair of guys that appear and you play 2, so I don't know why that never happened ... we're definitely supposed
to be like a group of 2 guys you have to play. They never showed up on my way to Santa." (The puzzle wall: "did we do away with that?
Which is fine, honestly." Leave it out.)

**Why it's missing:** Eric's Dec 17 design had "two minions at once (two boards)" as rounds 3 and 6 (`docs/briefs/holiday-dungeon.md`
section 4, `docs/decisions/2026-12-17-holiday-dungeon-plan.md`). The two-board match was built (`packages/app/src/two-boards.ts`,
`screens/TwoBoards.tsx`, `docs/areas/two-boards.md`). Then the token maze became the default (Dec 18) with four single minions
(`packages/app/src/dungeon-tokens/maze.ts`: Jingle 600, Tinsel 700, Sprout 900, Holly 1200) and the pair never moved over.

## What to build
- **One pair** in the token maze, on the main path so it can't be walked around (the maze test that no minion is skipped must cover
  it), between Sprout and Holly. Two minions standing side by side; either one seeing you spots you, both walk up together (reuse the
  single minion's "!" and walk-up for both), and their fight is a two-board match (`startTwoBoardMatch`, its default clock), both at
  Maia 900 (Eric's Dec 17 table: "two minions, 900 each"), powers off like the other minions.
- **Win:** both boards won (the two-board match's own `won`). Then both are beaten on the map and minimap, as a single minion's win.
  **Loss, draw, time or leaving:** the same as losing to a single minion (a life lost, the token back, the pair still there).
- Their art: two of the existing minion sheets (e.g. `little-snowman` and `little-reindeer`), so no new drawing. Give them short
  holiday names not used by any boss or minion; the fight card and the two boards show both names. Lines: reuse the minions'
  pattern; any new line follows `docs/rules/writing.md`.
- The run's saved state, the results' "Back to the dungeon" (no Play again, PR #1571), the camera's return after a fight (PR #1574:
  the scene's focus written from your pawn every frame) and the fight's result must all work for the pair as they do for one minion.
- Update `docs/areas/dungeon-tokens.md` (and `two-boards.md` where it says what uses it) and add a ~5-line decision note in
  `docs/decisions/` (the pair's place, names and strength).

## Checks (targeted lane, effort high)
- `node scripts/impact.mjs <files>` first, `--diff` before pushing.
- Typecheck; `packages/app/test/dungeon-*.test.ts` and the two-board tests; a unit test that the pair is on every way to the goal and
  that a two-board win marks both beaten (and a loss marks neither).
- e2e: one focused check in an existing dungeon spec (or the two-board spec) that walking into the pair starts the two-board match and
  that a result comes back to the maze. List any changed check old → new.
- Re-run the maze balance sim only if it counts fights (say what you found).
- Don't commit images. The director makes the key-size sheet and Eric's still.

## Branch and report
- Branch `claude/maze-pair` from main. Push at each real step. Don't open a PR; put the PR body's text in your report (never commit a
  PR body file). Commit messages end only with your session's `Claude-Session:` line, no Co-Authored-By naming a model.
- Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you built, why that way, the checks you changed,
  anything you weren't sure of. Then end.
- A second helper is changing Santa's missing piece at the same time (branch `claude/santa-missing-square`): stay out of
  `packages/chess/src/bosses/santa.ts` and `dungeon/holiday/SantaMissing.tsx`.
- Standing security rules: never print env vars, read auth/config files, inspect /proc, force-push, push empty commits, rebase a
  pushed branch, or disable TLS verification. American English everywhere.
