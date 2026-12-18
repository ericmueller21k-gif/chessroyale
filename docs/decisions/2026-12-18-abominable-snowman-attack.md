# The Abominable Snowman's attack and his place on the roster (Dec 18, 2026)

The director, Dec 18: each minion gets its own attack on a king, from its existing poses on the shared beats, with one small hit
effect; the snowman's joins follow the minions' PR (#1513).

**His attack** (`abominable-snowman-attack.ts`): he stomps in, rears up and brings his fist down on the king ten times, high then
low, and walks off: his match's own poses on the minions' `attackOnBeats`, nothing redrawn. A stomp would not reach the king's
square, so it is his fist. At the minions' scale he stands half again their height.

**His hit effect** (`abominable-snowman-effects.ts`, `thumpHit`): powder snow with sparks in his lights' colors. Its colors are
written out in its own file, so the board's effect table never loads his art. A test keeps them his palette's.

**His joins:** his roster row names his kit, and he is on `KING_ATTACKERS`, in the dungeon's kits and goodbyes, the facing and
side-size tables and the generated portraits.

**Frame rate (Eric, Dec 18):** the attack is made when first read and kept. Importing his files paints nothing.

**Not done here:** his place in the maze (after #1511).
