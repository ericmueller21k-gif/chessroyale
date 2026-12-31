# Rush's screen: loading, hero tricks and home's card (Dec 31, 2026)

- **PLAY waits only for the pieces, the effects and the sounds.** They're made from the start page on. The heroes are made after them, through the
  countdown and the battle, the likeliest to be played first. A hero played before he's made stands still in his own drawing until he is, and one
  whose file never comes is a big king. Waiting for every hero took 25 seconds on a slow phone.
- **A battle keeps only its own heroes' pictures.** Every hero ever met took 3 to 9 MB more each battle.
- **A hero's trick is drawn by what it does, never by whose it is** (`tricks.ts`), with the effects the pieces already have, so a new hero needs no
  drawing code. What has an event of its own isn't drawn twice, and a blow under 10 makes no sound, since one hero strikes every second.
- **The canvas stays at the screen's full sharpness (3x at most).** At 2x a full board ran at 33 frames a second instead of 21 on a phone slowed to
  a quarter, but in a test with no graphics chip. A real phone decides it.
- **Home shows Rush's card only on a device that has opened `/rush`,** so an admin's home is as it was until then and no test needs a setup line.
