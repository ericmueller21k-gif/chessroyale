Moo & Moon's barn: their home now has an inside, and their challenge has its own intro.

**What changed for players**
- Moo & Moon Meadow's card now says "Go in", and the old "Shop · Coming soon" is gone. Inside is a barn: a concrete aisle runs from the door between three cow stalls on each side (a Holstein, a Jersey and a red cow, chewing and swishing their tails). The board's big hay stack stands in the middle of the aisle with a bale seat on each side. The cowbell hangs over it from the rafters, and blue barn doors close the far end.
- Twinkle keeps the shop from the counter. With no Boss Crate yet, Talk makes Twinkle say a line in a bubble (#1476's crate-less keeper Talk).
- Challenging Moo & Moon now plays in the barn instead of leaving the town:
  - Moo moos as the Moon says a line.
  - The little star pops out from behind the hay stack and smacks the cowbell, which swings and clanks (a new cowbell sound).
  - The bell shines a beam of moonlight, and the board floats down it onto the hay.
  - Then his God King swing, and the usual flash and wipe.

**Code**:
- `shops/moo-art.ts` reuses Wrangler's walls, counter, lanterns and hay, recolored.
- `shops/moo-intro-art.ts` holds the star and the beam; `shops/intros/moo.ts` is the intro as data.
- New sound `mooBell`; a new area in `e2e/areas.json`.
- This branch merges #1476 (Chub & Chirp's burrow) for the shared crate-less keeper Talk, so merge #1476 first.

**Changed checks (old → new)**: each list gains "moo"; none guards a rule in eric.md.
- `boss-challenge.test.ts`
- `intro-timeline.test.ts`
- `shop-room.test.ts`
- `shop-talk-front.test.ts`

**Tests (local)**:
- Typecheck passes.
- The app unit tests pass, including the new `shop-moo.test.ts`.
- The boss kit passes (56).
- The new `e2e/moo-home.spec.ts` passes (3), and `e2e/boss-smoke.spec.ts` passes (21).
- Stills: `claude/room-moo-stills` @ 254460089.

**Lane**: boss (a room and an intro as data).
