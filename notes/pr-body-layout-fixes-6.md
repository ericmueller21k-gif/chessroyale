# Squads: who a squad plays and the bracket's headings are whole; the Cyclone's test allows for a stalled page

The layout audit's findings 61 and 62, and one test.

**What players see**
- Squads, Mercenary, the computer's list of squads (1536 × 730 and wider): who each squad plays is whole ("Round 2 · v Bishops"). The row's
  name and clock are 12 px (were 14), who it plays 11 (was 12), and the clock sits 8 px further right, in the row's empty edge. In the
  list a phone or tablet opens, only who it plays changes (12 to 11 px).
- Squads, the bracket in the side panel (a computer from 1100 px, a tablet on its side): "Final · Team vote" is whole, and so are names beside a score
  ("Bishops 1½" was cut too). Three equal columns, the cards' text 11 px (was 12).
- No new words.

**Findings 26, 49 and 50 were already fixed on main** (99f6327f, cb68242c), each with its check, so nothing changes for them here. The 1 v 1's
black pawn has its light outline on the vote, the match and the end page; the queue's pawns are always white.

**Checks**
- New, `e2e/squads-mercenary.spec.ts`, "who each squad plays…": nine sizes and 1100 × 700, touch and mouse. Fails on main's CSS at 1536 × 730,
  1920 × 1080, 1366 × 768, 1100 × 700 and 1024 × 768 (touch); passes here.
- Changed, `e2e/stranger.spec.ts`, the Cyclone (guards no rule in eric.md):
  - every stage drawn → every stage drawn, or the frames either side at least its length apart (`stepsDrawn`, read once the frame is drawn);
  - the twister's rise, loop and close each seen → the same rule;
  - three pieces flung → three whenever the split was drawn; the board without his queens → whenever the twister or the split was drawn;
  - the poof seen → seen, or the same rule over its 0.5 s.
  - Tried by hand: stalls over the twister, the split and the wind-down pass; the twister, the split, the close or the poof hidden with no
    stall each fail. A stall over the poof itself wasn't reproduced.

**Tests:** typecheck, and both changed tests on the phone project. Light lane. The sheet: `notes/sheets/layout-fixes-6.png` on
`claude/director-notes` (before and after, then every key size, light and dark).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRufBukg671Een3f3Xo
