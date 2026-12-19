# The dungeon's run saved on the server (Dec 18, 2026)

Step 4 of the approved plan ([2026-12-17-holiday-dungeon-plan.md](2026-12-17-holiday-dungeon-plan.md), "Saving"), adapted to the token
maze. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The calls:
- The whole maze run is stored (`dungeon_runs`, one row an account and maze), checked field by field. The server doesn't know the map.
  Only the ids in `DUNGEON_TOKENS.saved` are kept, so an account can't make rows of its own.
- Newest wins by the device's `savedAt` stamp, held to the server's clock. A tie keeps what's there. A device run with no stamp loses.
- The device's copy paints first. The server's is taken only on coming in, when it's newer and nothing has been played yet this visit.
- No fight is stored. A run waiting on one goes as it stood before that move, token returned.
- Checkpoints only, one request at a time. A move never saves.
- Progress only: nothing that pays, ranks or unlocks reads the table. A guest's run isn't carried to an account, as since Dec 14.
- The table keeps player data, so the privacy policy gains its line (`account-data.ts`'s rule), and the download and deleting cover it.
- Dec 19: the maze's second playtest gave the run six fields (the trail, the last way, the lit piece and its seed, the pickups). The
  server's check knows them, each optional, and a piece picked up is a checkpoint, as a present is.
