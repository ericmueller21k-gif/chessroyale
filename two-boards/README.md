# Two-board match: stills (never merged)

The mockup-first still for the two-board match (brief: notes/briefs/two-boards.md on claude/director-notes). Each sheet: the small
phone (360 x 640), a phone (390 x 844) and a computer (1440 x 900), with the God King's board pick showing (both boards glowing, the
dock asking for a board). Drawn over a real Boss alone screenshot of each size; the boards, faces and the dock's line are the mock.

- **Option A** (`two-boards-mockup-A.png`): Eric's words strictly, the height one board has on the boss battle screen split between two.
  Squares: 18 px (360 x 640), 22 px (390 x 844), 47 px (1440 x 900).
- **Option B** (`two-boards-mockup-B.png`, recommended): on phones the two boards also take the boss bar's room (no single boss to show:
  each board has its own portrait) and the dock's spare height (the dock at its least: its status row and the God King's row with your
  pawn). Squares: 25 px, 36 px, 50 px. A computer is about the same either way.

## The built screen

`two-boards-key-sizes.png` (Dec 18): the screen as built (branch claude/two-boards), at every key size (`scripts/key-sizes.mjs`'s list),
both boards waiting for your move. Eric, Dec 18: "vertical on phones and horizontal on wider for 2 boards": the boards are stacked or
side by side, whichever gives the bigger squares. Stacked: 28 px (360 x 640), 37 px (390 x 844), 42 px (430 x 932), 52 px (768 x 1024).
Side by side: 43 px (900 x 700), 67 px (1366 x 768, and the tablet across, laid out as the laptop and scaled), 92 px (1920 x 1080).
