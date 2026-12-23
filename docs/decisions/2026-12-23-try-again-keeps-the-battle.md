# Try again keeps the battle you asked for (Dec 23, 2026)

**Problem:** when a match's file fails, an older browser (CI's, Safari) can't fetch it again, so Try again loads the page again. The player
landed on home, the battle gone. When solo's own code failed, every PLAY said "Couldn't load the game" for good.

**Changed:** a solo battle still loading is kept through that reload and starts by itself (`stale.ts` `setStart`, `App.tsx` `startSolo`).
The next PLAY after "Couldn't load the game" loads the page again the same way.

**Calls:** a fight during a 1 v 1 search and a dungeon minion's aren't kept: they belong to the search and the maze. A battle from the town
starts again, but leaving it goes home.
