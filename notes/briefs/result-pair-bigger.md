# Result screen: the boss and your pawn drawn as big as the room allows (Eric, Dec 5)

Opus, effort high (shared layout every boss uses; drawing scale). Work ON the open PR's branch claude/boss-room-every-size (#1262):
pull it, add commits, push (no rebase, no force). Targeted lane.

Eric, Dec 5, looking at #1262's before/after sheet: *"the pawns look really small ... next to the bosses at the endgame screen ... it
still looks tiny ... it looks like it barely changed."* He's right: #1262 only stopped bosses being cut off. The pair's size didn't
change. Its row is as wide as the XP bar (`.rd-room`), so on a tablet or a computer the boss and pawn are about the height of a chess
piece in a mostly empty screen, and on phones they're small too (see notes/assets/boss-room-every-size/after-results.jpg).

Do this:
- Draw the pair (boss + your pawn) at one scale that fills the room the result screen really has: the space between the title block and
  the XP card, as tall as it can be, and as wide as the screen's content column allows (not only the XP bar's width). Keep the ratio
  between them exactly (docs/rules/eric.md: a figure keeps its size against the others), and keep #1262's rule that both stay whole,
  centered in their halves, 16 px apart.
- Phones: use the height that's free without the page scrolling or anything moving. On 360 x 640 the screen is full already: check that
  nothing below (XP card, coins, Play again, Home) moves down or off screen. If there's no free height, the pair keeps today's size there.
- Tablets and computers: the pair gets much bigger (fill the free height; cap it so the boss never gets taller than about the board's
  height in the match at that size).
- Every boss, every KEY_SIZE: the attack after a loss still stays on screen and never passes your pawn (watch Chandy frame by frame at 390).
- Before writing much code, send a quick mockup sheet: three bosses (Chandy, Big Boy, Folio) at all 8 key sizes, before | after, to
  notes/assets/result-pair-bigger/mockup.png on claude/director-notes, and stop for the director's look. Then build it for every boss and
  shoot the full after-results sheet (scripts/stills-boss-room.mjs).
- Update #1262's guard in e2e/boss-side.spec.ts if needed (inside the window, no sideways scroll), and add one check: the pair's height is
  at least a set share of the free room at the tablet and computer sizes. Update docs/areas/bosses.md and the decision note.
Commit messages end with only `Claude-Session: <your session url>`. Push at each real step; report; don't open PRs.
