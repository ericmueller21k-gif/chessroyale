# The two-board match: the calls made building it (Dec 17, 2026)

Eric: "start a new helper for the dual board thing, because we're gonna use that in the future for other dungeons and stuff."
How it works: `docs/areas/two-boards.md`.

1. **Layout B:** the boards also take the boss bar's room and the dock's spare height, so squares are 28 / 37 / 48 px (360 x 640,
   390 x 844, 1440 x 900); a strict split gives 18 / 22 px, too small for a thumb. For Eric; A is one rule in `two-boards.css`.
2. The +10 is added as each of your moves begins, as in Boss Battle, but not on each board's first move (Dec 18): the match
   starts at the 10:00 it shows. A move after your clock ran out loses on time.
3. Only the boards the God King can act on glow.
4. Powers off turns the ultimate off; a roster boss keeps its passive (the runner is the dungeon's PR 3). Minions have none.
5. One pool of charges; each board keeps its own Last Stand. A Last Stand on one board empties the pool for both (Dec 18).
6. One Maia worker serves both boards (`sharedMaia`), so a phone never holds two models.
7. No boss bar or move list. Leave takes two taps and counts as a loss.
8. The admin buttons and your pawn's hop follow the top board only (Dec 18).
