# Leaving the dungeon asks first

Branch `claude/dungeon-in-the-frame`, the follow-up to #1649. Lane: targeted (it also changes the town's own back step, which the two now share).

**What players see**
- Back in the dungeon, the phone's or browser's back gesture and the side menu's Chess Town all ask "Leave the dungeon?" with Stay and Leave.
  Leave goes to the town where you stood, or to the main menu if the dungeon was opened by its address. The run is saved.
- With the end card up the run is finished, so none of them asks.
- Escape closes the dungeon's big map and "Start over?". The right column's map button is greyed while a page covers the maze.
- Before, the gesture left the dungeon on screen under the town's address, and a second one left the site.

**How:** the town, the dungeon and its fights share the town's one history step (`TOWN_STEP`), so a run of fights leaves no dead back steps.

**Changed checks (old → new).** The last one is in the guard test of "Every screen of the game keeps its frame on a computer" (`eric.md`); what
it guards is the same.
- `e2e/dungeon-gate.spec.ts`: the maze's Back leaves at once → it asks, Stay keeps you in, Leave goes to the gate. Added: every frame going in
  from the town keeps the same two columns; the gesture asks after a fight; a new test of the gesture from the gate and by the address.
- `e2e/dungeon-santa-arrival.spec.ts`: added, with the end card up Back, the gesture and the side menu ask nothing.
- `packages/app/test/dungeon-gate.test.ts`: `onLeave` calls `leaveDungeon` → `askLeaveMaze`, which asks unless the run is finished; the town's address
  line `replaceState(null` → `replaceState(step`, with lines allowed between two of the steps.
- `e2e/dungeon-tokens.spec.ts`, "the dungeon keeps the game's frame…": the side menu's Chess Town leaves at once → by its question's Leave; added, Escape and the greyed map button.

**Tested, on the latest main:** app and e2e typecheck clean; three unit files, 49 passed; on phone and computer the changed tests, town-leave's
gesture and side menu tests and town.spec's "a deploy landed", 16 passed, 1 skipped by project. Before the last commits, the leave, back,
reload and table tests of town-leave, town-desktop, dungeon-save and dungeon-tokens: 34 passed. The rest is CI's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvbG3GRYFhqgkQ4arh
