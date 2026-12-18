# The two-board match: the calls made building it (Dec 17, 2026)

Eric: "start a new helper for the dual board thing, because we're gonna use that in the future for other dungeons and stuff." The brief
(`notes/briefs/two-boards.md` on `claude/director-notes`) and Eric's design (`docs/briefs/holiday-dungeon.md` section 4) fixed the
layout, the clock, the God King's pick and winning. These are the calls left to the build. The area page: `docs/areas/two-boards.md`.

1. **The boards take the boss bar's room and the dock's spare height (the mockup's option B).** Eric's words, read strictly (the
   height one board has on the boss battle screen, split in two), give 18 px squares on a 360 x 640 phone and 22 px on a 390 x 844 one,
   too small for a thumb (the plan's open question 5). There's no single boss to put in a bar, since each board has its own portrait,
   and the dock needs only its status row and the God King's row. So the boards take everything between the top line and the dock:
   28 px at 360 x 640, 37 px at 390 x 844, 48 px on a 1440 x 900 computer. Both mockups are on `claude/two-boards-stills`; if Eric
   wants A, the boards' room is one rule in `two-boards.css`.
2. **The increment is added as each move of yours begins**, once per move, as Boss Battle's clock does, so the dock's "+10" shows as
   in every boss battle. Both boards' first moves add it at the start (10:20).
3. **The God King's glow is on the boards he can act on now.** A board waiting for its boss's move can't take his move, so it doesn't
   glow; the dock's question still comes when only one board glows, so the pick works the same way every time.
4. **Powers off turns the ultimate off; a roster boss's passive stays.** The runner has no way to play a roster boss without its rules,
   and it's a full-suite file that the dungeon's minion work (PR 3, which adds the powerless path) is changing. Minions have no rules,
   so for them powers are off completely. The test address plays Ginger and Grex.
5. **His charges are one pool, and each board keeps its own Last Stand.** A board's save is that board's, as in its own battle; if he
   falls in one, his charges go to 0 for the match. The dive isn't drawn on the two-board screen yet: the board shows "The God King
   took your move back."
6. **Both boards share one Maia worker** through a small hook on `SoloMatch` (`maiaFrom`), so a phone never holds two models (about
   400 MB each). The match closes it as it ends and starts a new one on Try again, as a new Boss alone battle would.
7. **No boss bar and no move list.** Each board's boss is beside it (portrait, name, state). A phone's dock keeps the strip, so your
   pawn stands beside the God King as in Boss alone, with nothing in the panel, since one move list can't serve two boards.
8. **Leave is two taps in the top line** (the second within 3 s) and counts as a loss, so a stray tap never ends a match.
