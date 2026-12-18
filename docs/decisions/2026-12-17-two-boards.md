# The two-board match: the calls made building it (Dec 17, 2026)

Eric: "start a new helper for the dual board thing, because we're gonna use that in the future for other dungeons and stuff."
How it works: `docs/areas/two-boards.md`.

1. **Layout** (Eric, Dec 18: "vertical on phones and horizontal on wider for 2 boards"): whichever gives bigger squares. Stacked:
   28 / 37 / 42 / 52 px (the phones, the upright tablet); side by side: 43 / 67 / 92 px (900 x 700, 1366 x 768, 1920 x 1080).
2. The +10 is added as each of your moves begins, as in Boss Battle, but not on each board's first move (Dec 18): the match
   starts at the 10:00 it shows. A move after your clock ran out loses on time.
3. Only the boards the God King can act on glow.
4. Powers off turns the ultimate off; a roster boss keeps its passive (the runner is the dungeon's PR 3). Minions have none.
5. One pool of charges; each board keeps its own Last Stand. A Last Stand on one board empties the pool for both (Dec 18).
6. One Maia worker serves both boards (`sharedMaia`), so a phone never holds two models.
7. No boss bar or move list. Leave takes two taps and counts as a loss.
8. The admin buttons and your pawn's hop follow the top board only (Dec 18).
