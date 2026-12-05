# Your pawn at 3/4 of the average boss (Dec 5, 2026)

Eric, Dec 5, on #1262's result sheet: "it should just be relative to the size of the boss ... the pawn just needs to be a bit bigger ...
not take up the entire space ... about 3/4 the height of the average boss." (This replaces the brief's earlier "fill the room" plan.)

- **The number.** Every boss's idle, measured from its drawn pixels (`drawnBox`): 21 bosses average 77.2 sprite px tall (the Hidden Boss's
  132 counted at his 1.25 for the others' 2.25). Your pawn's drawing is 0.711 of its art box. So the box is 0.75 × 77.2 / 0.711 = 81.4 of a
  boss's sprite px: `--pawn-share` and `--pawn-bpx` on `:root` in styles.css. At the result screen's 2.25 that's 183 px (was 122, 1.8):
  the drawing was 0.50 of the average boss and is now 0.75.
- **The result screen** (`end-screen.css`): `--rd-pk` and the row's fit use `--pawn-bpx`. The pair keeps today's scale (2.25) where it
  fits; where the bigger pawn doesn't fit the row, both shrink together (Chandy at 360 to 430, Folio at 360 to 430). The pawn's middle
  never goes past the row's right edge less half its box. Nothing below moves down: the row's height is the boss's, so the XP card and
  buttons stay or move up where the pair shrinks.
- **Not changed: the match.** There the boss and the God King with your pawn are each fitted to their own side of the board (`sideSizes`,
  `--side-s` and `--king-k`), and a phone's boss stands in his bar. Measured against Chandy's scale, your pawn's drawing there runs from
  0.53 (768 x 1024) to 1.55 (900 x 700) of 3/4-average. Bringing the match to one scale is notes/briefs/boss-stage-center.md's job; the
  tower's lineup (`EndDuo`) fits each boss to a box of its own, so it has no shared scale to tie to either.
- **The guard:** `e2e/boss-side.spec.ts`, the Dec 5 key-size test: on the result screen your pawn's art box is `--pawn-bpx` of his sprite
  px within 2% at every key size; and a check that today's bosses still average 77.2 within 3% (a new boss that moves it: measure again).
