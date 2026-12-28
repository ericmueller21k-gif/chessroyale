# The Last Stand test measures a knocked-over pawn by its outline (Dec 28, 2026)

Main 039d0caf's full run had the end page's Last Stand test (`e2e/formats.spec.ts`) fail once and pass on its retry: "pawnHop right gutter",
376 of 374 px on the phone.

**Cause:** since the champion's finisher, a lost Boss Battle leaves your pawn knocked over until he helps it up. The test measured its art
box, a square. Tipped by 84 degrees, the box's empty corners pass the 16 px gutter; the pawn as drawn doesn't (at most 360 of 374 px, six
bosses at 390 wide). The test's battle is usually won or drawn, so it failed only when it was lost.

**Now:** while the pawn is turned, its outline is held inside the gutters; standing, its art box, as before. The check that it's centered in
its column waits for the champion to have gone. The game doesn't change.

It's a guard test, so Eric was asked: "Yea both fine" (Dec 28).

**The rule:** a box measured around a turned drawing isn't the drawing. When something starts to turn, look for tests that read its box.
