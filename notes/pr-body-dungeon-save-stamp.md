# The dungeon's save: one stamp sent twice keeps the play since

**What changed for players.** On a bad network you could lose what you played since a save. The wall of ice changes a run without a new
stamp, so one save could go up twice with two texts. When the second landed first and its answer was lost, the first one's refusal read as
another device's copy, and the next visit took the older run. Now your play is kept. No new text, no screen change.

**How.**
- `saveDungeonRun` leaves `wallDown` out when it compares the run it holds with the one sent. Only the `saved` it answers changes: the
  write itself, its conditions and `santa_lives` are as they were. No schema change.
- The app's own guess at this (`landed`, server-save.ts) goes.
- The field is dropped, not set to false as the brief had it. That version fails its own direct test on today's main: a run kept before
  the wall has no such field, so setting it puts it after `id` (added by #1610) and the texts differ.

**Questions checked.**
- Which wall is kept: the one in the copy that landed first. The device's next save carries its own.
- Can a broken wall be lost or gained: no. The account's ledger is the wall, the run follows it where it's loaded, breaking it again spends
  nothing ("had"), and the Snowman's match checks the ledger. If the ledger's word can't be read on another device, an older copy can show
  the wall standing there until it can.
- Does anything else change a run under its stamp: not in today's app (about 89,000 randomly played runs loaded, joined and taken,
  fights waiting among them). An app update that adds a field's default or moves a present can, and so can counted tokens (commented out in
  settings.ts): a second send is then refused and that visit's play is lost. The area page says so, with the rule: stamp the changed run anew.
- A tie between two devices' stamps still reads as another device's copy, unless the two runs are the same but for the wall.

**Tests.** The brief's direct test and one on the server (both orders, the field missing, any other difference refused, `santa_lives` kept).
Four files, 174 tests, and the typecheck pass. Random orders 20000 to 39999, all four setups, on this machine:

| App and server | Seeds that fail |
|---|---|
| main | 6 (23575, 26138, 28310, 28334, 31747, 32744) |
| this PR | 0 |
| main's app on this PR's server (a tab not yet reloaded) | 0 |

No e2e was run locally.

**Changed checks:** two added, none removed, one changed. The random orders' fight: started from (17,7) wherever the run stood → starts
where the run stands (order 51873 failed with no fault in the game, and passes now; main's six still fail on main with it). **Lane:** full (`full-e2e`), stored data, with a fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtZhEdkD3GFXDLQtwM
