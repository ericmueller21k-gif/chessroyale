# A battle whose files won't load is never lost (Dec 23, 2026)

**Problem:** an older browser (CI's, Safari) keeps a failed file until the page loads again. Try again landed on home, the battle gone; PLAY
said "Couldn't load the game" for good; a tower floor stayed black; a maze fight left you on home, and your next battle counted as that fight.

**Changed:** a solo battle or a tower floor still loading is kept through the reload (`setStart`). PLAY's or the maze's second failure loads the page again. A
floor goes down to the lobby, a maze fight back to the maze, each saying why, nothing lost. The start itself sets `dungeonReturn`.

**Calls:** a fight during a 1 v 1 search isn't kept. A battle from the town starts again, but leaving it goes home.
