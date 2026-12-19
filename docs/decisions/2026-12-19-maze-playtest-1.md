# The token maze after Eric's first playtest (Dec 19, 2026)

Eric, on his iPhone: "keep the music running for the dungeon except for vs Santa", the lit tiles "need to look like they occupy the
square", "the pawn should run the same way they do in the town or if you have a rider", "they spot you and run up then the match loads",
and "it glitched and showed the main menu for a sec".

- The maze's theme carries through a minion's fight; a fight's ask names its theme, so Santa's plays `santa`.
- No Fight card: the minion walks up, the bosses' default wipe covers the screen, and the match loads under it.
- The home flash: App closed the maze before the battle was set. It now waits under the wipe; coming back, the maze opens under black
  until drawn. A per-frame e2e check guards it.
- Call made: the maze keeps its own pace (170 ms a tile, the town's is 90) so the camera keeps up on long slides (`DUNGEON_TOKENS.stepMs`).
How it works now: docs/areas/dungeon-tokens.md.
