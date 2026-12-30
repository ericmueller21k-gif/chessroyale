Every 1 v 1 shows the pieces each player has taken, beside their clock, and everything around the board sits at one distance from it. Focus mode gets a list of the moves and a flag with the draw and Resign.

**What players see**
- Pieces taken, left of each clock, in the order taken: one, a stack of two, or the stack with a small "×3". Every 1 v 1, normal screen and Focus mode.
- Pawn, name, medal, pieces and clock all end about 7 px from the board. The clock and "Your move" have no box. On phones a rank is its medal alone.
- Focus mode: the moves with their times, a tap looks back; one line above them says only what it must; a flag by the gear has "Offer a draw" and "Resign"; their draw offer covers the list's first two rows. A bigger board on phones.
- The normal screen's buttons and chat line up with the board on phones where it spans the screen.
- The 1 v 1 tutorial points at the pieces after your first capture. Its match has a new capture, 3… d5 4. Bxd5.
- A 16-letter name beside a flag and all 15 pieces can end in "…" on the normal screen at 360 px.

**Protocol (full lane):** two optional fields, `DuelView.times` and a move's `took`. An older app or server ignores them.

**Checks changed (old → new).** None is named in `docs/rules/eric.md`.
- `ranked-1v1`, a computer's strip: a 16-letter name whole at every window → every window but 1280 × 600 (no key size).
- `ranked-1v1`, a phone's strips: name whole at 430, 390 and 360 px → 430 and 390. Rank "Transcendent" beside its medal from 390 px → its medal alone.
- `ranked-1v1`, Rapid: 16-letter names whole at 390 × 664 and 360 × 640 → never under 11 px. One size from the vote to 9:59, as before.
- `focus-mode`, a real game: Focus mode's board, strips and draw button in the normal screen's places → the same board and strips on a computer, a bigger board on a phone.
- `focus-mode`, whose turn it is: read from the "Your move" line → from the running clock (the line is gone). Its phone steps back with the arrow keys, as it has no Previous and Next buttons.
- `tutorial-duel` (unit and e2e): the match's moves and steps → with the new capture and its step.

**New checks:** the pieces taken from the moves; each piece's and medal's drawing against the real pictures; even gaps; nothing moves in Focus mode through a move, an offer and a lost connection; the distances read off the drawn pixels at all 8 key sizes, both screens.

**Results:** typecheck clean; app and 1 v 1 rules unit tests 5,435 passed, 4 skipped; server and core 4,715 passed; the 1 v 1 e2e specs run locally pass on phone and desktop. The whole suite hasn't run: this touches shared files, so the PR runs it.

Stills: branch `stills/captured-pieces`, commit 666ef0e66.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw1KeBfsuhGiBeE5xx
