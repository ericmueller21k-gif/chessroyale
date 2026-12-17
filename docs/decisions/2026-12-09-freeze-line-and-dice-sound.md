# A used Freeze's sound and line, and the Dice Block's own voice (Dec 9, 2026)

**Eric:** "I used freeze ... it should have made the freeze noise and your king says something like their bishop is frozen! Or the enemy
says "Nooo not my bishop""; on the dice, after hearing the mockups: "The third one is good, the muted one", "an alternating, like
infinitely playing sound", "Let's go right in the middle at 50".

- **Freeze (the item)** has no moment of its own (its hold lands as the turn is dealt again), so its arrival plays on the board as this
  device first sees the hold land (DiceCast.tsx `freshFreeze`): Ginger's bolt with his crackle (his freeze cue's sound), the cold burst,
  his ice forming with its crackle. One line names the piece, picked by the landing's key so every screen hears the same one: half the
  time the God King's ("Their bishop is frozen!"), half the boss's ("Nooo, not my bishop!"; dice-lines.ts `FREEZE_LINES`). A reload
  before your move plays the arrival again; the line is said once.
- **The dice's voice** (sound.ts `diceSpin`, `diceLand`; only the dice uses it): Eric's "muted" flute from the mockup, its level 0.57 to
  match the steel pan's peak (measured offline: 0.565 against 0.324 at the landing's notes). The spin alternates C6 and G5, one note every
  `TOWER_SHOP.dice.sound.stepMs` (50; 40 and 60 are the other two he heard), while the cube tumbles and while the reel spins; the landing
  and the reel's stop each play three G5s. `hopperTick` and `hopperStop` are no longer the dice's. The piece's thump stays.
- Found while checking: a cast's marks formed again on a piece another hold already marked (a Moonbeam on the Freeze item's iced knight
  replayed the ice and its crackle). A cast now animates only marks of its own kind.
