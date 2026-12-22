# The Holiday Dungeon sits in the game's frame on a computer

Branch `claude/dungeon-in-the-frame`. Lane: targeted. Stills: branch `stills/dungeon-frame`, folder `stills/`.

**What players see**
- **On a computer** the dungeon is the middle of Chess Town's own frame. The side menu and the right column keep their places going in and
  coming back. Phones, upright tablets and windows under 1024 px keep the whole screen.
- **Back and Start over** are 44 px buttons in a solid bar with the title between them, in light and dark.
- **Start over asks first.** Nothing asked before. The end card's own Start over still doesn't, because that run is finished.
- **The side menu works.** Shop & crates, Daily Quests, Play with friends, Profile and Ladder open over the maze. Anything that leaves it asks "Leave the dungeon?"
  and nothing is lost: the run is saved.
- **The right column** has a button for the dungeon's map. The town's chat and settings buttons are greyed there.
- On a big window the tokens, the minimap and the line of text are larger. A lost fight's line is shorter, so it no longer covers the
  minimap on a phone: "Jingle won. You get your move back, with one extra life left."

**How:** the town's frame is now `WorldFrame` (`town/TownPage.tsx`), drawn once for both. The maze sizes itself by its box, not the window.

**Changed checks (old → new).** None guarded a rule in `docs/rules/eric.md` before this PR.
- `e2e/dungeon-tokens.spec.ts`: a tapped tile, the queen's tiles, the tray and the big map inside the window → inside the maze's box; a
  present's words in the middle of the window → of the maze's box; Start over by one tap → by the tap and its question's yes.
- `e2e/dungeon-tokens`, `dungeon-save` and `dungeon-santa-arrival` specs: the old loss line's words → the new ones. Added: two loss lines
  measured at two rows; `dungeon-gate.spec.ts`: the columns the same in the town, the maze, back from a fight and the town again.
- `packages/app/test/dungeon-gate.test.ts`: the Back steps read inside `onLeave` → inside `leaveDungeon`, which `onLeave` calls.
- `packages/app/test/dungeon-camera.test.ts`: six framed boxes added to its sizes.
- New, and the guard of the new rule in `eric.md` ("Every screen of the game keeps its frame on a computer"): "the dungeon keeps the game's
  frame on a computer…". The columns are the same elements in the same places in every frame of the change to the town.

**Tested:** typecheck clean; the five unit files around the dungeon and the town's frame; on the computer project the dungeon-tokens, save, gate,
last-stretch and Santa-arrival specs (run before the loss line changed; the gate again after); on the phone the tokens, save and Santa-arrival specs and the gate's trip. The rest is CI's. Looked at in every
key size plus 1536 x 730 and 2000 x 1030, light and dark, and the cards at three sizes. `@perf` (phone, two runs each): our part of a
frame 2.32 and 2.31 ms, main 2.93 and 2.32; the forest 19.0 and 20.6 fps, main 20.1 and 19.1.

**For the director:** the black wipe into a fight still covers the whole window, because a fight has its own columns.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvbG3GRYFhqgkQ4arh
