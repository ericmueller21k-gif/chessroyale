# The reveal's names check waits for the phone's board (Dec 23)

"The reveal's names" (`squads-play.spec.ts`) failed once on #1704's run: two sets of places where one belongs. Not the reel. The check
makes the window 390 px wide just before it, and for one frame about 15 ms later the board still had 1920's 984 px. The names stood by
that board, and the check read them. It happened in 2 of 30 tries under load.

The check now waits for the 390 px window and a board that fits it. Then, as before, no name may move by a pixel from the names' first
frame until the reel has landed. No app change.
