# Try again keeps the battle you asked for (Dec 23, 2026)

**Problem:** install.spec's "won't load" test failed once on PR #1719. When the match's file fails, an older browser (CI's, Safari) can't
fetch it again, so Try again loads the page again. The player landed on home with nothing picked, and their battle was gone.

**Changed:** a solo battle whose screens aren't in yet is kept through that reload and starts by itself on the new page, as Chess Town and
Boss Battle already come back (`stale.ts` `setStart`, `App.tsx` `startSolo`). When the page reloads is unchanged.

**Calls:** a fight during a 1 v 1 search and a dungeon minion's aren't kept: they belong to the search and the maze. A battle from the town
starts again, but leaving it goes home, not back to the town.
