# Board edges, parts 2 and 3 (two helpers, one each)

Read `notes/briefs/rules-common.md`, then `notes/briefs/board-edges-build.md` (the design, step 8's groups), then part 1's branch
`claude/board-edges-1` (f5682f46f, its PR is open): `--edge`, `useBoardEdges`, `TakenLine`/`TakenSide`, `takenAt`, `e2e/board-edges.spec.ts` (`SCREENS`)
and `docs/decisions/2026-12-30-board-edges.md`. Your branch starts from it. Reuse its pieces; write no second version of any.

- **Part 2** (`claude/board-edges-2`): Squads (option C at 360 x 640; pieces beside the arrows on computers), the two boards, the Hidden Boss's four boards.
- **Part 3** (`claude/board-edges-3`): Auto Chess (under your row), puzzles (no captured pieces), replays, watched games (the 1 v 1's clock boxes go).

What Eric said: everything around the board sits "that same distance from the board", flush with its edges, in every mode, no random boxes.
Captured pieces: tight even gaps, two of a kind stacked diagonally, from three on a tiny gray "x3". Room for them is always there, so nothing shifts.

Rules that matter here
- Only the 8 `KEY_SIZES`. Nothing in between.
- No guard's number changes. If one must, stop and tell the director.
- Figures keep their size against each other, whole on the screen. No name ends in "…" because of this change: smaller letters first.
- All six languages fit in the narrower status box: run the language entries for your screens with GitHub's letters and plain.
- Back (#1949), Focus mode and the etchings (#1944, open) touch nearby files: keep your edits small there.
- The two parts run at once. Part 2 owns `two-boards.css`, the Squads screens and the Hidden Boss's room; part 3 owns Auto Chess, puzzles, replays and
  watched games. Both add lines to `SCREENS`. Don't touch part 1's files beyond what your screens need.
- Part 1 may still get a fix: when the director says it has merged, merge origin/main once, before your last run.

Deliver: your sha, a PR body (`notes/pr-body-board-edges-<n>.md`, 40 lines at most, changed checks old → new), before/after stills at every key size on
`stills/board-edges-<n>` (dark; 390 and 1366 also light), each cell looked at by you. No PR, no waiting on CI. Remove no test and skip none.
