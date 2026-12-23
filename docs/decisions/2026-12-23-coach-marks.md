# Squads' tips keep their place when the board changes (Dec 23, 2026)

The three first-time tips were drawn inside the match view, which is made again for each board the screen shows. "Jump to my next board" changes
the board 0.6 seconds after your move, so the tips went back to the first one and "Don't show these again" was unticked.

They are now drawn beside the match view, as the "you're out" card has been since Dec 21. `e2e/squads-three-boards.spec.ts`, "the coach marks
keep their place…", holds the jump until the last tip is up, so it doesn't depend on the machine's speed.
