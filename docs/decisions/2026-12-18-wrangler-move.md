# Wrangler's move (Dec 18, 2026)

**What:** Wrangler had no move animation: his kit played his idle for the `move` beat, so he stood still while his move lines ("Giddy-up.")
showed. Every boss but the Hidden Boss, who stands still on purpose, has a move with a sound. Now `move` (`characters/pig.ts`) has him lean
toward the board and pump his coil fist twice, with a spur clicked down on the second pump (cue `jingle`, his own `pigJingle`), then spin
on into his idle. It lasts about 0.7 s, in 8 frames.

**Calls made:**
- He looks the way he's drawn: every place turns him to face the board, so turning his head to our right turned him away from it on a
  computer (the first draft did that).
- A fist pump, not a wave outward: his coil arm is on his side away from the board, so waving it out pointed away from the board too.
- It's made after his other animations, so their frames stay pixel for pixel as they were (parts are cached by the first frame that
  makes them). That was checked by hashing every frame before and after.
- On his first move, the long pull, the pump plays and the Long Pull banner then takes over his spot, as before.

**Test:** `packages/app/test/pig.test.ts`, "moves with his own animation".
