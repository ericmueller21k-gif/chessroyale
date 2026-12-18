# Bosses centered on the select's platform by their body, no drawn ground shadows, the stage sized to its room (Dec 4, 2026)

Eric, Dec 4 (hunchess.com/boss): "we need to go through every fucking screen size and make sure that these bosses are standing in the
center"; "The zebra has a gray shadow underneath him. The stranger has just a flat bar and he sits lower. And then the cow sits really high
... they should all have the exact same position with their feet in the center ... centered from their body ... just go through and measure
it." And in the match: "why does the stranger here need this shadow?"; the God King's crowns "covered up"; the Stranger's words left at his
spot while he struck at e4. Brief: notes/briefs/boss-stage-center.md (director-notes).

## Why it kept coming back

- **Feet:** the stage stood a boss by `ch.foot[0]`, which for many drawings isn't under his body; one boss at a time got a hand number
  (Big Boy's `STAGE_FOOT_X`). **Now** every boss is measured from his own drawing (characters/stand.ts `bodyOf`), so a new boss needs no edit.
- **Wide figures** were slid to stay on the spot, which moved their body off the middle. **Now** the body stays on the middle and the figure
  is drawn smaller where it must be, measured over every idle frame.
- **Depth:** the frame's bottom edge stood on the line, and frames have different empty rows under the feet (Moo 6, the Stranger 4 with his
  bar). **Now** the lowest body row stands on the line.
- **Overlap:** the platform's size was guessed from the window's height (`100dvh - 547px` on a phone, `625px` on a computer), constants
  right only for the grid height they were measured with. At 900 to 1100 px the grid is four rows of 90 px and the stage ran under START.
  **Now** the room is measured (BossSelect `fit`, `--bs-fit`), and where it can't hold a 110 px platform the tiles give up the height.
- **Shadows:** every boss drew a ground shadow layer of its own (a dark ellipse, the Stranger's black bar, Don Dough's grey line), on top of
  the platform's shadow on the select and on the plain page in the match. **Now** one rule in the shared drawing path leaves them out.

## Calls made (the helper's)

- **The body's middle is the mean column of its pixels** (props, shadow and glows out). Tried and compared on every boss: the feet's span
  (thrown off by tails on the ground: Smudgy, Chandy, Moo), the box's middle (thrown off by tails, trunks, wings), `foot` (hand-set). The
  mean reads right for all, and agrees with Big Boy's Oct 25 guard (his feet within 4 px).
- **Props are named in the kit** (`props`: part-name prefixes): Ginger's cane, Grex's sparkler, Hollow's lights, Big Boy's lollipop, Sawyer's
  saw, Wrangler's lasso, Alfil's ankus, Smudgy's brush and palette, Moo's moon, Puddles' hose, Babur's balloons, Dash's clock, Don Dough's
  slung rifle, the Hidden Boss's book, Chandy's rifle. That's data about what a part is, never a place; a test checks each names a drawn part.
- **No shadow layer is kept, even mid-jump.** Keeping it while off the ground was tried: Boingo's idle (a pogo bounce) and Folio's hover then
  flash a shadow on and off, or keep one always. Dropped everywhere; the specks that mark where a boss dropping in will land stay. The God
  King's shadow goes too (he stands on the same page).
- **The crowns** (`.gk-unit-charges`) sit in front of his figure: his frame hangs about 10 px past his button into their row.
- **Words follow a boss** drawn by a `.boss-moment` while his spot's figure is hidden, placed by that figure's head with the board's squares
  allowed; with no room they wait hidden. Dash and the Hidden Boss keep their own (`dash-say`, `rc-say`).

## Not done: one scale for the pawn and every boss on the select (item 8)

The match on a computer (the reference) draws every boss at one scale `s` and your pawn at `s / 2`: your pawn's box is 74 of the bosses'
pixels. On the select at 1536 x 864 one scale that fits the tallest boss on the stage (the Hidden Boss, 136 body px, in the room above the
platform, about 273 px) is about 2.0 screen px a boss px: Big Boy would stand 145 px, Alfil 164 and Chub & Chirp 156, under the floors of
Eric's Nov 12 guard (1.1x today's: 200, 198 and 184), and at 1920 x 1080 further under (1.9x). Building it breaks that guard, so per the
brief it's reported to the director, not built.
