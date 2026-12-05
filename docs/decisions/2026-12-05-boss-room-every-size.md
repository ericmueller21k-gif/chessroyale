# Every boss, every key size, with your pawn (Dec 5, 2026)

Eric, Dec 5, on Chandy's result screen (drawn half off the left edge with room to his right): *"Even though he has a big size, he clearly
could be moved over to the right a bit, which means we haven't actually audited and gone and looked at every boss on every different
screen size with a pawn and seen how it looks and just made logical decisions about sizing."* And: *"we'll probably have to run a check
for every boss to make sure there's not more of these things."*

## The audit

`node scripts/stills-boss-room.mjs <dir>` takes every boss (21) at every key size (`KEY_SIZES`, 8) on three screens: the battle as your
turn waits (his bar or his side, the God King and your pawn), a phone's corner cast (a power brought at once with `?power=`) and the result
screen after a resign. It writes a sheet per screen and lists every figure whose painted box leaves the window. Before this change:

- **The result screen:** Chandy at 360, 390 and 430 (his rifle 45 px past the left edge at 360, and the page scrolled sideways), Timber
  at 360 and 390 (his saw), Folio at 360 (a wing tip).
- **A phone's corner cast:** Timber at 390, 430 and 768 (his saw 9 px past the edge). Not in the box list but plain on the sheet: every
  boss without a corner box of its own was squeezed into Boingo's 72:94 box (Ginger, Jefferson, Big Boy, Sawyer, Birdie, the Stranger,
  Don Dough; Don Dough the thinnest), the cause of Chandy's "squished" from the same playtest.
- **The battle:** Timber at a tablet held across (1024 × 768): his saw 9 px past the left edge (900 to 1099 px draws the boss at 1×, and
  the window's room was sized for Sawyer's reach; only Folio had a hand-set extra, `--bs-head: 14px`).

Everything else was whole at every size.

## The rule, in shared code (no number per boss)

- **The result screen** (`ResultDuo.tsx`, `end-screen.css`): the row is its column's width (a container, at most 420 px). ResultDuo gives
  how far left and right of his feet he's drawn in the figures this result shows him in (his idle, plus his victory on a loss or his
  defeat on a win: his props and swings included). His whole drawing's middle stands at the left half's middle and your pawn's at the right
  half's; he moves right only as far as his whole drawing needs to stay in the row, and left only as far as 16 px to your pawn needs.
  Where his drawing, 16 px and your pawn don't fit the row at his size (2.25; the Hidden Boss's 1.25), the pair is drawn smaller together,
  your pawn at 1.8 / 2.25 of his scale as before, so the two keep their sizes against each other (Eric's Dec 4 rule). After a loss
  (his victory), Chandy is drawn at 1.74 at 360 px, 1.90 at 390 and 2.12 at 430, the Stranger at 2.03 and 2.22 at 360 and 390, Folio at
  2.15 at 360; every other boss, and every boss on a tablet or a computer, stays at 2.25.
- **A phone's corner cast** (`PowerParts.tsx` `Cast`, `styles.css` `.pm-caster`): every boss is drawn in his own frame's shape, never
  another's box; a boss without a corner set by hand is sized from his bar's size against Boingo's (26% of the board for his 72 px at 1.12)
  with his feet where Boingo's stand (10% across, 16.5% down), so his size against the board is his bar's. Then he's nudged right only as
  far as his drawing needs to start inside the window's left edge (`castLeft`: the cast's and its after-idle's frames, turned as he
  stands). The hand-set corners (Wrangler, Alfil, Chub & Chirp, Smudgy, Moo, Puddles, Babur, Folio, Timber, Hollow, Sawyer) keep their
  places as custom properties; Timber's moves by 7 to 12 px, Hollow's by up to 2.5 px (390 and 430) and Wrangler's warning by about 24 px
  at 390, each only to be whole on the screen. The hand-tied throws (Chub's carrots, Babur's hoops, Smudgy's brush) leave from boxes that
  didn't move, and Hollow's darkness leaves his chest in his nudged box (`casterNudge`; Dec 5, docs/decisions/2026-12-05-small-fixes.md).
- **Beside the board from 900 to 1099 px** (`BossCharacter.tsx` `sideHead`): `--bs-head`, how much further than Sawyer's 44 sprite px his
  drawing reaches out from his box's middle (SIDE_REACH, turned as he stands, with his box's shift), worked out from his drawing for every
  boss. Folio's hand-set 14 px goes.

## Calls

- **Facing what he acts on.** At the board's top-left corner every boss faces the board (as since Nov 17). Standing on the other side,
  facing the piece, stays Chandy's alone (`castFit`): the other bosses' throws (pies, bolts, carrots, hoops, sparks, blocks, the brush's
  paint) leave from the top-left corner in board units, so moving the thrower would leave them behind. A boss whose cast throws nothing can
  take `castFit` later; the corner box is now the same shape and size as his, so that's a one-line change.
- **The pair shrinks, not overlaps.** Overlapping your pawn, or cropping the rifle, both break a standing rule (16 px apart; whole on
  screen); a smaller pair keeps both and the ratio.
- **The guard:** `e2e/boss-side.spec.ts`, "every key size (Eric, Dec 5): <boss> whole in the window in the battle and on the result
  screen, with the God King and your pawn": for every boss, the phone project at 360 × 640, 390 × 844, 430 × 932, 768 × 1024 and
  1024 × 768 (touch), the computer project at 900 × 700, 1366 × 768 and 1920 × 1080: every frame he rests in drawn inside the window
  (the result: the frames the row stands him by), the God King and your pawn too, and nothing scrolling sideways. A new test; Eric's Nov 4
  guard above it is unchanged.
- **Left as found (not boss placement):** at 360 × 640 the God King's opening line covers your pawn in the dock until it clears, and the
  result's title runs under the gear button at 360 px. Both are for the director's queue.
