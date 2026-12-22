# Leaving the dungeon asks first

Branch `claude/dungeon-in-the-frame`, the follow-up to #1649. Lane: targeted (it also changes the town's own back step, which the two now share).

**What players see**
- Back in the dungeon, the phone's or browser's back gesture and the side menu's Chess Town all ask "Leave the dungeon?" with Stay and Leave.
  Leave goes to the town where you stood, or to the main menu if the dungeon was opened by its address. The run is saved.
- With the end card up the run is finished, so none of them asks.
- Escape closes the dungeon's big map and "Start over?". The right column's map button is greyed while a page covers the maze.
- Never two questions at once. A kept game's card or "Forfeit your game in progress?" is on top and alone: Escape (new, everywhere it's asked)
  and, in the dungeon, a back gesture are the question's Cancel, and the card waits for Resume or Forfeit. A minion's fight waits while "Leave
  the dungeon?" or a page is over the maze.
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

- `e2e/dungeon-save.spec.ts`: added, a kept game's card or question and "Leave the dungeon?" are never up together.

**Tested, with main at e01112c05 merged in:** app and e2e typecheck clean; five unit files, 149 passed; the whole dungeon-gate, dungeon-save,
dungeon-santa-arrival and dungeon-tokens specs on phone and computer, 66 passed. The rest is CI's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvbG3GRYFhqgkQ4arh
