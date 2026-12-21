# The dungeon's save: #1522's second review fixes (Dec 21, 2026)

The delta review found a run written into the wrong account and a session that was never saved. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The calls:
- Following the account's wall writes the device's run only when it's yours.
- Back from a fight, its result waits for the server's answer under the cover; a copy saved elsewhere is taken and the result dropped.
  An answer after the wait that can't be taken says so in the maze's line.
- One send at a time, leaving included; an answer never lowers the copy agreed on.
- A stamp above a fast clock's copy steps up at random, under a second. Ties were too rare to need a device id.
- A run with no record isn't yours; the tests' seeds write one (`keepMazeRun`).
- Start over waits with the tokens.
