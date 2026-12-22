# A covered room and a covered maze stop drawing

A shop's room stops drawing while a page covers it, and the maze stops drawing under its big map. Players see no change on screen.
A room's own small sounds stop with it (the town's already did); its music plays on. No new text.

- `TownPage.tsx` holds the crate opening's cover while a page hides the room. Daily Quests and Play with friends are cards the room
  shows round, so it keeps drawing under those (new `see` flag from `App.tsx`).
- `ShopRoom.tsx` finishes what's under way before it stops (an intro, a walk, a run to a door). Stopped at once, a battle would have
  waited for the page to close. At rest, a crate opening still stops it on the spot.
- `DungeonTokens.tsx` skips the drawing only. The maze's rules and timers run on, and a walk or a meeting is drawn to its end.

**Measured** (local builds, no graphics chip; draw calls a frame, frames a second on the page on top, before → after; the hunt's 84 and 87 calls weren't reproduced)

| Covered | Phone | Laptop |
|---|---|---|
| Room under Shop & crates | 6 → 0 calls, 39 → 60 fps | 5 → 0 calls, 45 → 60 fps |
| Maze under the big map | 9 → 0 calls, 20 → 60 fps | 9 → 0 calls, 12 → 60 fps |

**Checked by hand, phone and laptop**
- Closing: the first frame without the cover is already a newly drawn one, for the room and the maze.
- Resized (the phone turned) and hidden then shown while covered (the hiding was simulated): 1 room frame, 4 maze frames, then none.
- A page opened over Babur's intro (laptop): the battle starts after 9.3 s, 9.4 s on main.
- All eight key sizes: the page is opaque and covers the whole room; 0 frames under it.
- Santa's "!" with the big map open over it, then closed: over his head in every frame, also after a resize under the map.
- Not checked: a real phone, and a page opened over the Hidden Boss's summoning or a Battle Tower walk-in.
- Stills: branch `stills/covered-rooms`, d15eaed7. "Tablet across" has black bars above and below; main's are the same to the pixel.

**Checks:** one changed, two waits added, none removed. `dungeon-santa-arrival.test.ts` (not a guard in `docs/rules/eric.md`), Santa's "!":
- Old: `world.draw(now, sceneAt(now));`, then `placeBang();`. New: `world.draw(…);`, whatever it's handed, then `placeBang();`, once a
  frame. It fails with `placeBang()` moved before the draw, and with it taken out.
- Added, and both fail on main's code: `chubchirp-home.spec.ts` (a walk ends under a page, the room then draws 0 frames, and draws again
  after closing) and `dungeon-tokens.spec.ts` (0 maze frames under the big map, and it draws again after closing).
- `dungeon-tokens.spec.ts`, two waits for `data-drawn="1"`: the Snowman's wall, back from the match (#1628's flake), and the big test's
  reload. With the first frame held back 2.5 s both fail without the wait and pass with it; the file's other tests pass as they are.
- Passed locally: typecheck, app unit tests (4,383), the big test, the wall, the burrow (phone, computer), Boingo's opening (phone); the
  last two before main was merged in. **Lane:** targeted; `ShopRoom.tsx` runs every spec in CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjz6x1fNq3xLLw3PQ
