# A dungeon fight has no Play again; the map shows only what's beside your walk (Dec 19)

Eric, Dec 19: "After you beat a minion, it says play again. We don't want the option to play again... it's only back to dungeon as
the option." And: "the mini map is also showing me where I haven't been yet."

- A fight begun in the dungeon passes no `again` to its results (App.tsx), so `ResultsScreen` shows "Back to the dungeon" alone, as
  its main (gold) button. Every other results screen is unchanged.
- `DUNGEON_TOKENS.reveal` 4 → 1: the tiles beside each tile you walk, so a side path or a pickup shows once you reach it.
